"""Sign-in for App Review.

Apple's reviewer can't read an emailed code, so one configured address accepts
one configured code. Both are unset everywhere except production during review,
and the route answers 404 while either is missing. A successful sign-in also
makes sure the reviewer has a sample plan with a second person in it, because
picks need at least two people.
"""

import secrets

import httpx
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .config import get_settings
from .models import Plan, PlanParticipant, PlanStatus, Profile
from .providers import get_places_provider
from .security import new_share_token

REVIEWER_NAME = "App Review"
COMPANION_ID = "app-review-companion"
COMPANION_NAME = "Sam"
COMPANION_WISHES = {
    "cuisines": ["Italian", "Thai"],
    "dietary_notes": ["Vegetarian"],
    "max_price_level": 2,
    "notes": "Something cozy and not too loud, under $30.",
}
SAMPLE_TITLE = "Friday dinner (sample)"


def is_enabled() -> bool:
    settings = get_settings()
    return bool(settings.tableus_review_email and settings.tableus_review_code.get_secret_value())


def matches(email: str, code: str) -> bool:
    settings = get_settings()
    email_ok = secrets.compare_digest(
        email.strip().lower().encode(), settings.tableus_review_email.strip().lower().encode()
    )
    code_ok = secrets.compare_digest(
        code.strip().encode(), settings.tableus_review_code.get_secret_value().encode()
    )
    return email_ok and code_ok


async def issue_sign_in(email: str) -> tuple[str, str]:
    """Return (subject, token hash) for the reviewer, creating the Auth user if needed.

    The client exchanges the token hash for a session with Supabase, the same
    way it would after following an emailed sign-in link. No email is sent.
    """
    settings = get_settings()
    key = settings.supabase_service_role_key.get_secret_value()
    if not key or not settings.supabase_url:
        raise HTTPException(status_code=503, detail="Sign-in is not available right now")
    base = f"{settings.supabase_url.rstrip('/')}/auth/v1/admin"
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    try:
        async with httpx.AsyncClient(timeout=10, follow_redirects=False) as client:
            created = await client.post(
                f"{base}/users", headers=headers, json={"email": email, "email_confirm": True}
            )
            # 422 means the reviewer already exists, which is the usual case.
            if created.status_code not in {200, 201, 422}:
                raise HTTPException(status_code=503, detail="Sign-in is not available right now")
            link = await client.post(
                f"{base}/generate_link", headers=headers, json={"type": "magiclink", "email": email}
            )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=503, detail="Sign-in is not available right now") from exc
    if link.status_code != 200:
        raise HTTPException(status_code=503, detail="Sign-in is not available right now")
    body = link.json()
    subject = body.get("id") or (body.get("user") or {}).get("id")
    token_hash = body.get("hashed_token") or (body.get("properties") or {}).get("hashed_token")
    if not subject or not token_hash:
        raise HTTPException(status_code=503, detail="Sign-in is not available right now")
    return str(subject), str(token_hash)


async def ensure_sample_plan(session: AsyncSession, subject: str) -> None:
    """Give the reviewer an open plan that already has a second person and their wishes."""
    reviewer = await session.get(Profile, subject)
    if not reviewer:
        reviewer = Profile(id=subject, display_name=REVIEWER_NAME)
        session.add(reviewer)
    companion = await session.get(Profile, COMPANION_ID)
    if not companion:
        session.add(Profile(id=COMPANION_ID, display_name=COMPANION_NAME, ai_consent=True))
    elif companion.ai_consent is None:
        companion.ai_consent = True
    await session.flush()

    open_plan = await session.scalar(
        select(Plan.id)
        .join(PlanParticipant, PlanParticipant.plan_id == Plan.id)
        .where(PlanParticipant.profile_id == subject, Plan.status != PlanStatus.finalized.value)
        .limit(1)
    )
    if open_plan:
        await session.commit()
        return

    location = await get_places_provider().resolve_location(get_settings().tableus_review_location)
    plan = Plan(
        organizer_id=subject,
        share_token=new_share_token(),
        title=SAMPLE_TITLE,
        location_label=location.label,
        location_place_id=location.place_id,
    )
    session.add(plan)
    await session.flush()
    session.add(PlanParticipant(plan_id=plan.id, profile_id=subject, constraints={}))
    session.add(PlanParticipant(plan_id=plan.id, profile_id=COMPANION_ID, constraints=COMPANION_WISHES))
    await session.commit()
