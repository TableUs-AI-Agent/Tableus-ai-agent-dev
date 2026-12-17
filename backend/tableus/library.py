"""What a person's plans leave behind: the places their groups chose, places they saved,
and the people they keep eating with. Everything here is built from plans they were in."""

from collections import defaultdict
from datetime import UTC, datetime
from typing import cast

from fastapi import APIRouter, HTTPException
from sqlalchemy import exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from .api import _place_details, _place_out, _places, ok
from .auth import CurrentProfile, DbSession
from .models import (
    Candidate,
    Plan,
    PlanParticipant,
    PlanStatus,
    Profile,
    ProfilePlace,
    RecommendationRun,
)
from .providers.base import Place
from .schemas import (
    BeenPlaceOut,
    CrewMemberOut,
    CrewOut,
    CrewPlanOut,
    Envelope,
    MyPlaceIn,
    MyPlaceOut,
    MyPlacesOut,
    MyStatsOut,
    PlanStatusValue,
    SavedPlaceOut,
)

router = APIRouter(prefix="/api/v1/me", tags=["v1"])

# Each list is one page of place details; Google's terms keep those out of our database,
# so every place shown is a fresh lookup.
PAGE = 30


def _decided(profile_id: str):
    """(plan, place ID) for every decided plan this person is in, newest first."""
    return (
        select(Plan, Candidate.place_id)
        .join(PlanParticipant, PlanParticipant.plan_id == Plan.id)
        .join(Candidate, Candidate.id == Plan.finalized_candidate_id)
        .where(
            PlanParticipant.profile_id == profile_id,
            Plan.status == PlanStatus.finalized.value,
        )
        .order_by(Plan.updated_at.desc())
    )


@router.get("/places", response_model=Envelope[MyPlacesOut])
async def my_places(profile: CurrentProfile, session: DbSession):
    decided = (await session.execute(_decided(profile.id).limit(PAGE))).all()
    # A place the group chose twice shows once, at its latest dinner.
    been: dict[str, Plan] = {}
    for plan, place_id in decided:
        been.setdefault(place_id, plan)
    mine = {
        row.place_id: row
        for row in await session.scalars(
            select(ProfilePlace).where(ProfilePlace.profile_id == profile.id)
        )
    }
    saved = sorted(
        (row for row in mine.values() if row.saved_at and row.place_id not in been),
        key=lambda row: cast(datetime, row.saved_at),
        reverse=True,
    )[:PAGE]
    details = await _available_details(profile.id, list(been) + [row.place_id for row in saved])
    return ok(MyPlacesOut(
        been=[
            BeenPlaceOut(
                place=_place_out(details[place_id]),
                plan_id=plan.id,
                plan_title=plan.title,
                decided_at=plan.updated_at,
                would_return=mine[place_id].would_return if place_id in mine else None,
            )
            for place_id, plan in been.items()
            if place_id in details
        ],
        saved=[
            SavedPlaceOut(
                place=_place_out(details[row.place_id]),
                saved_at=cast(datetime, row.saved_at),
            )
            for row in saved
            if row.place_id in details
        ],
    ))


async def _available_details(viewer_id: str, place_ids: list[str]) -> dict[str, Place]:
    """Details for the places that still exist. If one has closed for good, the batch
    fails; then look them up one by one so the rest of the list still shows."""
    try:
        return {place.place_id: place for place in await _place_details(viewer_id, place_ids)}
    except HTTPException as exc:
        if exc.status_code != 422:
            raise
    found: dict[str, Place] = {}
    for place_id in place_ids:
        try:
            found.update({place.place_id: place for place in await _places("get_places", [place_id])})
        except HTTPException as exc:
            if exc.status_code != 422:
                raise
    return found


async def _seen_in_my_plans(session: AsyncSession, profile_id: str, place_id: str) -> bool:
    """Only places TableUs suggested to this person can be saved or rated."""
    return bool(await session.scalar(
        select(exists().where(
            Candidate.place_id == place_id,
            Candidate.run_id == RecommendationRun.id,
            RecommendationRun.plan_id == PlanParticipant.plan_id,
            PlanParticipant.profile_id == profile_id,
        ))
    ))


@router.put("/places/{place_id}", response_model=Envelope[MyPlaceOut])
async def update_my_place(
    place_id: str, body: MyPlaceIn, profile: CurrentProfile, session: DbSession
):
    row = await session.scalar(
        select(ProfilePlace).where(
            ProfilePlace.profile_id == profile.id, ProfilePlace.place_id == place_id
        )
    )
    # A place already in someone's list stays editable after they leave its plan.
    if not row and not await _seen_in_my_plans(session, profile.id, place_id):
        raise HTTPException(status_code=404, detail="That place isn't in any of your plans")
    if not row:
        row = ProfilePlace(profile_id=profile.id, place_id=place_id)
        session.add(row)
    now = datetime.now(UTC)
    if body.saved is not None:
        row.saved_at = (row.saved_at or now) if body.saved else None
    if body.clear_rating:
        row.would_return, row.rated_at = None, None
    elif body.would_return is not None:
        row.would_return, row.rated_at = body.would_return, now
    await session.commit()
    return ok(MyPlaceOut(
        place_id=place_id, saved=row.saved_at is not None, would_return=row.would_return
    ))


async def _crews(session: AsyncSession, profile_id: str) -> list[CrewOut]:
    """Everyone this person planned with, grouped by the exact set of people in each plan."""
    mine = select(PlanParticipant.plan_id).where(PlanParticipant.profile_id == profile_id)
    rows = (
        await session.execute(
            select(Plan, Profile)
            .join(PlanParticipant, PlanParticipant.plan_id == Plan.id)
            .join(Profile, Profile.id == PlanParticipant.profile_id)
            .where(Plan.id.in_(mine), Profile.id != profile_id)
            .order_by(PlanParticipant.joined_at)
        )
    ).all()
    plans: dict[str, Plan] = {}
    people: dict[str, dict[str, str]] = defaultdict(dict)
    for plan, member in rows:
        plans[plan.id] = plan
        people[plan.id][member.id] = member.display_name
    groups: dict[frozenset[str], list[Plan]] = defaultdict(list)
    names: dict[frozenset[str], dict[str, str]] = {}
    for plan_id, members in people.items():
        key = frozenset(members)
        groups[key].append(plans[plan_id])
        names[key] = members
    crews = []
    for key, crew_plans in groups.items():
        last = max(crew_plans, key=lambda plan: plan.updated_at)
        crews.append(CrewOut(
            members=[
                CrewMemberOut(profile_id=member_id, display_name=name)
                for member_id, name in names[key].items()
            ],
            plan_count=len(crew_plans),
            last_plan=CrewPlanOut(
                id=last.id,
                title=last.title,
                status=cast(PlanStatusValue, last.status),
                location_label=last.location_label,
                updated_at=last.updated_at,
            ),
        ))
    crews.sort(key=lambda crew: crew.last_plan.updated_at, reverse=True)
    return crews


@router.get("/crews", response_model=Envelope[list[CrewOut]])
async def my_crews(profile: CurrentProfile, session: DbSession):
    return ok(await _crews(session, profile.id))


@router.get("/stats", response_model=Envelope[MyStatsOut])
async def my_stats(profile: CurrentProfile, session: DbSession):
    decided = _decided(profile.id).subquery()
    dinners, places = (
        await session.execute(
            select(func.count(), func.count(func.distinct(decided.c.place_id))).select_from(decided)
        )
    ).one()
    return ok(MyStatsOut(
        dinners_decided=dinners,
        places_tried=places,
        crews=len(await _crews(session, profile.id)),
    ))

