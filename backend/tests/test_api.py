import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from main import app
from tableus import limits, push
from tableus.config import get_settings
from tableus.db import SessionFactory, init_database
from tableus.models import Plan, PlanParticipant, Profile, PushToken
from tableus.providers.base import ProviderError
from tableus.providers.deterministic import DeterministicAiProvider

BOSTON = {"location_label": "Boston, MA", "latitude": 42.3601, "longitude": -71.0589}


@pytest.fixture(scope="module", autouse=True)
async def database() -> None:
    await init_database()


@pytest.fixture
async def client():
    limits.reset()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as value:
        yield value


def as_user(user_id: str) -> dict[str, str]:
    return {"X-Demo-User-ID": user_id}


async def new_profile(client: AsyncClient, user_id: str, name: str = "Guest") -> None:
    response = await client.put("/api/v1/me", headers=as_user(user_id), json={"display_name": name})
    assert response.status_code == 200, response.text


async def new_plan(client: AsyncClient, organizer: str = "demo-organizer", **body) -> dict:
    response = await client.post(
        "/api/v1/plans", headers=as_user(organizer), json={"title": "Friday dinner", **BOSTON, **body}
    )
    assert response.status_code == 200, response.text
    return response.json()["data"]


async def join(client: AsyncClient, created: dict, user_id: str) -> dict:
    response = await client.post(
        f"/api/v1/plans/{created['plan']['id']}/join",
        headers=as_user(user_id),
        json={"share_token": created["share_token"]},
    )
    assert response.status_code == 200, response.text
    return response.json()["data"]


async def test_errors_use_one_envelope(client: AsyncClient) -> None:
    missing = await client.get("/api/v1/plans/does-not-exist", headers=as_user("demo-organizer"))
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "http_404"
    assert missing.json()["request_id"]

    invalid = await client.post("/api/v1/plans", headers=as_user("demo-organizer"), json={})
    assert invalid.status_code == 422
    assert invalid.json()["error"]["code"] == "validation_error"


async def test_first_sign_in_creates_a_profile_with_standing_tastes(client: AsyncClient) -> None:
    before = await client.get("/api/v1/me", headers=as_user("new-person"))
    assert before.status_code == 404

    created = await client.put(
        "/api/v1/me",
        headers=as_user("new-person"),
        json={"display_name": "  Sam   Kwak ", "taste_profile": "Spicy food, no shellfish"},
    )
    assert created.status_code == 200
    me = created.json()["data"]
    assert me["display_name"] == "Sam Kwak"
    assert me["taste_profile"] == "Spicy food, no shellfish"
    assert me["can_create_plans"] is True

    renamed = await client.put(
        "/api/v1/me", headers=as_user("new-person"), json={"display_name": "Sam"}
    )
    assert renamed.json()["data"]["taste_profile"] == "Spicy food, no shellfish"


async def test_complete_shared_plan_flow(client: AsyncClient) -> None:
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    assert created["plan"]["share_token"] == created["share_token"]

    listed = await client.get("/api/v1/plans", headers=as_user("demo-organizer"))
    summary = next(item for item in listed.json()["data"] if item["id"] == plan_id)
    assert summary["participant_count"] == 1
    assert summary["viewer_is_organizer"] is True

    joined = await join(client, created, "demo-guest")
    assert len(joined["participants"]) == 2
    assert joined["share_token"] == created["share_token"]

    saved = await client.patch(
        f"/api/v1/plans/{plan_id}/constraints",
        headers=as_user("demo-guest"),
        json={"dietary_notes": ["vegetarian"], "notes": "somewhere we can talk"},
    )
    assert saved.status_code == 200

    generated = await client.post(
        f"/api/v1/plans/{plan_id}/recommendations",
        headers=as_user("demo-organizer"),
        json={"query": "group-friendly dinner"},
    )
    assert generated.status_code == 200, generated.text
    plan = generated.json()["data"]
    assert plan["status"] == "voting"
    assert len(plan["candidates"]) == 4
    assert all(item["reasoning"] and item["place"]["name"] for item in plan["candidates"])
    ids = [item["id"] for item in plan["candidates"][:3]]

    for user_id, ranking in [("demo-organizer", ids), ("demo-guest", [ids[1], ids[0], ids[2]])]:
        voted = await client.put(
            f"/api/v1/plans/{plan_id}/vote", headers=as_user(user_id), json={"ranking": ranking}
        )
        assert voted.status_code == 200
    plan = voted.json()["data"]
    assert all(person["has_voted"] for person in plan["participants"])
    assert plan["my_vote"] == [ids[1], ids[0], ids[2]]

    guest_finalize = await client.post(
        f"/api/v1/plans/{plan_id}/finalize", headers=as_user("demo-guest"), json={}
    )
    assert guest_finalize.status_code == 403

    finalized = await client.post(
        f"/api/v1/plans/{plan_id}/finalize", headers=as_user("demo-organizer"), json={}
    )
    assert finalized.status_code == 200
    # Both rankings give ids[0] and ids[1] five points; the AI's order breaks the tie.
    assert finalized.json()["data"]["finalized_candidate_id"] == ids[0]

    locked = await client.patch(
        f"/api/v1/plans/{plan_id}/constraints", headers=as_user("demo-guest"), json={"notes": "x"}
    )
    assert locked.status_code == 409

    reopened = await client.post(
        f"/api/v1/plans/{plan_id}/reopen", headers=as_user("demo-organizer")
    )
    assert reopened.json()["data"]["status"] == "voting"

    changed = await client.patch(
        f"/api/v1/plans/{plan_id}/constraints", headers=as_user("demo-guest"), json={"notes": "x"}
    )
    assert changed.json()["data"]["status"] == "collecting"
    assert changed.json()["data"]["candidates"] == []


async def test_conflicting_cuisine_wishes_still_produce_recommendations(
    client: AsyncClient,
) -> None:
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    await join(client, created, "demo-guest")
    for user_id, cuisine in [("demo-organizer", "Italian"), ("demo-guest", "Japanese")]:
        await client.patch(
            f"/api/v1/plans/{plan_id}/constraints",
            headers=as_user(user_id),
            json={"cuisines": [cuisine], "max_price_level": 1},
        )

    generated = await client.post(
        f"/api/v1/plans/{plan_id}/recommendations", headers=as_user("demo-organizer"), json={}
    )

    assert generated.status_code == 200, generated.text
    names = {item["place"]["cuisine"] for item in generated.json()["data"]["candidates"]}
    assert {"Italian", "Japanese"} <= names


async def test_outsiders_and_stale_links_are_turned_away(client: AsyncClient) -> None:
    await new_profile(client, "outsider")
    created = await new_plan(client)
    plan_id = created["plan"]["id"]

    hidden = await client.get(f"/api/v1/plans/{plan_id}", headers=as_user("outsider"))
    assert hidden.status_code == 403

    rotated = await client.post(
        f"/api/v1/plans/{plan_id}/share-token/rotate", headers=as_user("demo-organizer")
    )
    assert rotated.status_code == 200
    stale = await client.post(
        f"/api/v1/plans/{plan_id}/join",
        headers=as_user("outsider"),
        json={"share_token": created["share_token"]},
    )
    assert stale.status_code == 404


async def test_plans_hold_at_most_eight_people(client: AsyncClient) -> None:
    created = await new_plan(client)
    for index in range(7):
        await new_profile(client, f"crowd-{index}")
        await join(client, created, f"crowd-{index}")
    await new_profile(client, "crowd-late")
    full = await client.post(
        f"/api/v1/plans/{created['plan']['id']}/join",
        headers=as_user("crowd-late"),
        json={"share_token": created["share_token"]},
    )
    assert full.status_code == 409


async def test_plan_creation_respects_the_creator_allowlist(
    client: AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(get_settings(), "tableus_plan_creator_emails", "demo-guest@tableus.local")
    refused = await client.post(
        "/api/v1/plans", headers=as_user("demo-organizer"), json={"title": "Hi", **BOSTON}
    )
    assert refused.status_code == 403
    me = await client.get("/api/v1/me", headers=as_user("demo-organizer"))
    assert me.json()["data"]["can_create_plans"] is False
    allowed = await client.post(
        "/api/v1/plans", headers=as_user("demo-guest"), json={"title": "Hi", **BOSTON}
    )
    assert allowed.status_code == 200


async def test_new_plans_have_per_person_and_overall_daily_caps(
    client: AsyncClient, monkeypatch
) -> None:
    await new_profile(client, "busy-host")
    monkeypatch.setattr(get_settings(), "plans_per_person_per_day", 2)
    for _ in range(2):
        await new_plan(client, "busy-host")
    capped = await client.post(
        "/api/v1/plans", headers=as_user("busy-host"), json={"title": "Hi", **BOSTON}
    )
    assert capped.status_code == 429
    assert "2 plans today" in capped.json()["error"]["message"]

    async with SessionFactory() as session:
        total = await session.scalar(select(func.count()).select_from(Plan))
    monkeypatch.setattr(get_settings(), "plans_per_person_per_day", 1000)
    monkeypatch.setattr(get_settings(), "plans_per_day", total)
    full = await client.post(
        "/api/v1/plans", headers=as_user("demo-organizer"), json={"title": "Hi", **BOSTON}
    )
    assert full.status_code == 429
    assert "limit for new plans today" in full.json()["error"]["message"]


async def test_one_person_can_get_picks(client: AsyncClient) -> None:
    created = await new_plan(client)
    solo = await client.post(
        f"/api/v1/plans/{created['plan']['id']}/recommendations",
        headers=as_user("demo-organizer"),
        json={},
    )
    assert solo.status_code == 200, solo.text
    assert len(solo.json()["data"]["candidates"]) == 4


async def test_only_consenting_people_have_their_wishes_sent_to_the_ai(
    client: AsyncClient, monkeypatch
) -> None:
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    await join(client, created, "demo-guest")
    for user_id, note, consent in [
        ("demo-organizer", "spicy please", True),
        ("demo-guest", "quiet room", False),
    ]:
        me = await client.put(
            "/api/v1/me",
            headers=as_user(user_id),
            json={"display_name": user_id, "taste_profile": f"{note} always", "ai_consent": consent},
        )
        assert me.json()["data"]["ai_consent"] is consent
        await client.patch(
            f"/api/v1/plans/{plan_id}/constraints",
            headers=as_user(user_id),
            json={"dietary_notes": ["vegetarian"], "notes": note},
        )

    seen = []
    original = DeterministicAiProvider.recommend

    async def spy(self, query, diners, places):
        seen.extend(diners)
        return await original(self, query, diners, places)

    monkeypatch.setattr(DeterministicAiProvider, "recommend", spy)
    generated = await client.post(
        f"/api/v1/plans/{plan_id}/recommendations", headers=as_user("demo-organizer"), json={}
    )
    assert generated.status_code == 200, generated.text
    assert len(seen) == 2
    sent = " ".join(f"{d.notes} {d.taste} {d.dietary_notes}" for d in seen)
    assert "spicy please" in sent
    assert "quiet room" not in sent
    assert sum(1 for d in seen if d.dietary_notes) == 1

    # The asker's "anything else?" note follows their own answer.
    seen_queries = []

    async def spy_query(self, query, diners, places):
        seen_queries.append(query)
        return await original(self, query, diners, places)

    monkeypatch.setattr(DeterministicAiProvider, "recommend", spy_query)
    for user_id in ("demo-guest", "demo-organizer"):
        again = await client.post(
            f"/api/v1/plans/{plan_id}/recommendations",
            headers=as_user(user_id),
            json={"query": "near the river"},
        )
        assert again.status_code == 200, again.text
    assert seen_queries == ["", "near the river"]


async def test_ai_failure_leaves_the_plan_unchanged(client: AsyncClient, monkeypatch) -> None:
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    await join(client, created, "demo-guest")

    async def broken(self, *args):
        raise ProviderError("Gemini is temporarily unavailable")

    monkeypatch.setattr(DeterministicAiProvider, "recommend", broken)
    failed = await client.post(
        f"/api/v1/plans/{plan_id}/recommendations", headers=as_user("demo-organizer"), json={}
    )
    assert failed.status_code == 503
    plan = await client.get(f"/api/v1/plans/{plan_id}", headers=as_user("demo-organizer"))
    assert plan.json()["data"]["status"] == "collecting"


async def test_recommendations_are_rate_limited_per_person(
    client: AsyncClient, monkeypatch
) -> None:
    monkeypatch.setattr(get_settings(), "recommendations_per_hour", 1)
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    await join(client, created, "demo-guest")
    url = f"/api/v1/plans/{plan_id}/recommendations"
    assert (await client.post(url, headers=as_user("demo-organizer"), json={})).status_code == 200
    assert (await client.post(url, headers=as_user("demo-organizer"), json={})).status_code == 429
    assert (await client.post(url, headers=as_user("demo-guest"), json={})).status_code == 200


async def test_only_the_organizer_deletes_a_plan(client: AsyncClient) -> None:
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    await join(client, created, "demo-guest")
    refused = await client.delete(f"/api/v1/plans/{plan_id}", headers=as_user("demo-guest"))
    assert refused.status_code == 403
    deleted = await client.delete(f"/api/v1/plans/{plan_id}", headers=as_user("demo-organizer"))
    assert deleted.status_code == 200
    gone = await client.get(f"/api/v1/plans/{plan_id}", headers=as_user("demo-organizer"))
    assert gone.status_code == 404


async def test_deleting_an_account_hands_shared_plans_to_the_next_person(
    client: AsyncClient,
) -> None:
    await new_profile(client, "leaving", "Leaving")
    await new_profile(client, "staying", "Staying")
    shared = await new_plan(client, organizer="leaving")
    await join(client, shared, "staying")
    solo = await new_plan(client, organizer="leaving")

    deleted = await client.delete("/api/v1/me", headers=as_user("leaving"))
    assert deleted.status_code == 200

    async with SessionFactory() as session:
        assert await session.get(Profile, "leaving") is None
        assert await session.get(Plan, solo["plan"]["id"]) is None
        kept = await session.get(Plan, shared["plan"]["id"])
        assert kept is not None and kept.organizer_id == "staying"
        remaining = await session.scalar(
            select(func.count()).select_from(PlanParticipant).where(
                PlanParticipant.plan_id == kept.id
            )
        )
        assert remaining == 1


async def test_phones_hear_when_picks_are_ready_and_when_the_plan_locks(
    client: AsyncClient, monkeypatch
) -> None:
    sent: list[list[dict]] = []

    async def deliver(messages: list[dict]) -> list[str]:
        sent.append(messages)
        return ["ExponentPushToken[gone]"]

    monkeypatch.setattr(push, "deliver", deliver)
    await new_profile(client, "phone-guest", "Guest")
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    await join(client, created, "phone-guest")
    await join(client, created, "demo-guest")
    await new_profile(client, "outsider", "Outsider")
    for user_id, token in [
        ("outsider", "ExponentPushToken[outsider]"),
        ("demo-organizer", "ExponentPushToken[organizer]"),
        ("demo-guest", "ExponentPushToken[gone]"),
        ("phone-guest", "ExponentPushToken[guest]"),
    ]:
        saved = await client.put(
            "/api/v1/me/push-token", headers=as_user(user_id), json={"token": token}
        )
        assert saved.status_code == 200, saved.text
    bad = await client.put(
        "/api/v1/me/push-token", headers=as_user("phone-guest"), json={"token": "not-a-token"}
    )
    assert bad.status_code == 422

    await client.post(
        f"/api/v1/plans/{plan_id}/recommendations", headers=as_user("demo-organizer"), json={}
    )
    # Only people in the plan hear about it, and not the person who asked for picks.
    assert sorted(message["to"] for message in sent[-1]) == [
        "ExponentPushToken[gone]", "ExponentPushToken[guest]"
    ]
    assert sent[-1][0]["data"] == {"planId": plan_id}
    assert "Vote" in sent[-1][0]["body"]

    finalized = await client.post(
        f"/api/v1/plans/{plan_id}/finalize", headers=as_user("demo-organizer"), json={}
    )
    winner = next(
        item["place"]["name"] for item in finalized.json()["data"]["candidates"]
        if item["id"] == finalized.json()["data"]["finalized_candidate_id"]
    )
    # Expo said the first phone was gone, so it isn't tried again.
    assert [message["to"] for message in sent[-1]] == ["ExponentPushToken[guest]"]
    assert winner in sent[-1][0]["body"]

    # A phone that signs in as someone else follows them, and signing out stops it.
    await client.put(
        "/api/v1/me/push-token", headers=as_user("demo-organizer"),
        json={"token": "ExponentPushToken[guest]"},
    )
    removed = await client.request(
        "DELETE", "/api/v1/me/push-token", headers=as_user("demo-organizer"),
        json={"token": "ExponentPushToken[guest]"},
    )
    assert removed.status_code == 200
    async with SessionFactory() as session:
        assert await session.get(PushToken, "ExponentPushToken[guest]") is None
        assert await session.get(PushToken, "ExponentPushToken[organizer]") is not None


async def test_health_endpoints(client: AsyncClient) -> None:
    assert (await client.get("/health")).json()["status"] == "ok"
    assert (await client.get("/health/ready")).json()["status"] == "ready"


async def test_a_leaving_guest_bumps_the_plan_so_others_refresh(client: AsyncClient) -> None:
    await new_profile(client, "brief-guest")
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    await join(client, created, "brief-guest")
    before = (await client.get(f"/api/v1/plans/{plan_id}/revision", headers=as_user("demo-organizer"))).json()
    assert (await client.delete("/api/v1/me", headers=as_user("brief-guest"))).status_code == 200
    after = (await client.get(f"/api/v1/plans/{plan_id}/revision", headers=as_user("demo-organizer"))).json()
    assert after["data"]["updated_at"] != before["data"]["updated_at"]


async def test_plan_reads_that_refresh_places_are_rate_limited(
    client: AsyncClient, monkeypatch
) -> None:
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    await join(client, created, "demo-guest")
    await client.post(f"/api/v1/plans/{plan_id}/recommendations", headers=as_user("demo-organizer"), json={})
    monkeypatch.setattr(get_settings(), "plan_reads_per_hour", 2)
    limits.reset()
    url = f"/api/v1/plans/{plan_id}"
    assert (await client.get(url, headers=as_user("demo-guest"))).status_code == 200
    assert (await client.get(url, headers=as_user("demo-guest"))).status_code == 200
    assert (await client.get(url, headers=as_user("demo-guest"))).status_code == 429
    # Revision polling never touches Places and stays available.
    assert (await client.get(f"{url}/revision", headers=as_user("demo-guest"))).status_code == 200


@pytest.mark.parametrize(("status", "allowed"), [(200, True), (403, False), (404, False)])
async def test_new_profiles_require_a_live_sign_in(monkeypatch, status, allowed) -> None:
    import httpx
    from fastapi import HTTPException

    from tableus import accounts

    settings = get_settings()
    monkeypatch.setattr(settings, "tableus_auth_mode", "supabase")
    monkeypatch.setattr(settings, "supabase_url", "https://example.supabase.co")
    monkeypatch.setattr(settings, "supabase_service_role_key", type(settings.supabase_service_role_key)("service"))
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(status, json={})

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        accounts.httpx, "AsyncClient",
        lambda **kwargs: real_client(transport=httpx.MockTransport(handler), **kwargs),
    )
    if allowed:
        await accounts.confirm_sign_in_exists("user-token")
    else:
        with pytest.raises(HTTPException) as captured:
            await accounts.confirm_sign_in_exists("user-token")
        assert captured.value.status_code == 401
    assert seen[0].url.path == "/auth/v1/user"
    assert seen[0].headers["Authorization"] == "Bearer user-token"


async def test_place_photos_are_signed_redirects_cached_per_place(
    client: AsyncClient, monkeypatch
) -> None:
    from tableus import photos
    from tableus.providers.deterministic import DeterministicPlacesProvider

    photos.reset()
    monkeypatch.setattr(get_settings(), "google_maps_api_key", "places-key")
    calls: list[str] = []

    async def photo_uri(self, name: str) -> str:
        calls.append(name)
        return "https://lh3.googleusercontent.com/photo"

    monkeypatch.setattr(DeterministicPlacesProvider, "photo_uri", photo_uri)
    path = photos.photo_path("places/place1/photos/a")
    assert path and path.startswith("/api/v1/place-photos?")
    assert "places-key" not in path

    first = await client.get(path)
    second = await client.get(path)
    assert first.status_code == second.status_code == 302
    assert first.headers["location"] == "https://lh3.googleusercontent.com/photo"
    assert calls == ["places/place1/photos/a"]

    forged = await client.get(path.replace("place1", "place2"))
    unsigned = await client.get("/api/v1/place-photos", params={"name": "places/p/photos/a", "sig": "0"})
    assert forged.status_code == unsigned.status_code == 404
    assert photos.photo_path("not-a-photo-name") is None
    assert len(calls) == 1
    photos.reset()


async def test_fixture_places_have_no_photo_link(client: AsyncClient) -> None:
    created = await new_plan(client)
    await new_profile(client, "demo-guest")
    await join(client, created, "demo-guest")
    response = await client.post(
        f"/api/v1/plans/{created['plan']['id']}/recommendations",
        headers=as_user("demo-organizer"), json={"query": ""},
    )
    assert response.status_code == 200, response.text
    place = response.json()["data"]["candidates"][0]["place"]
    assert place["photo_url"] is None
    assert place["photo_credits"] == []


async def test_review_sign_in_is_off_unless_configured(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/review-sign-in", json={"email": "review@example.com", "code": "123456"}
    )
    assert response.status_code == 404


async def test_review_sign_in_seeds_one_open_sample_plan(client: AsyncClient, monkeypatch) -> None:
    from pydantic import SecretStr

    from tableus import review

    settings = get_settings()
    monkeypatch.setattr(settings, "tableus_review_email", "Review@Example.com")
    monkeypatch.setattr(settings, "tableus_review_code", SecretStr("246810"))
    issued: list[str] = []

    async def issue_sign_in(email: str) -> tuple[str, str]:
        issued.append(email)
        return "review-subject", "hashed-token"

    monkeypatch.setattr(review, "issue_sign_in", issue_sign_in)
    body = {"email": " review@example.com ", "code": "246810"}

    wrong = await client.post("/api/v1/review-sign-in", json={**body, "code": "135791"})
    assert wrong.status_code == 401
    assert issued == []

    first = await client.post("/api/v1/review-sign-in", json=body)
    assert first.status_code == 200, first.text
    assert first.json()["data"] == {"token_hash": "hashed-token"}
    assert issued == ["review@example.com"]
    again = await client.post("/api/v1/review-sign-in", json=body)
    assert again.status_code == 200

    plans = (await client.get("/api/v1/plans", headers=as_user("review-subject"))).json()["data"]
    assert len(plans) == 1
    plan = (
        await client.get(f"/api/v1/plans/{plans[0]['id']}", headers=as_user("review-subject"))
    ).json()["data"]
    assert plan["title"] == review.SAMPLE_TITLE
    assert len(plan["participants"]) == 2
    # Two people are in, so the reviewer can ask for picks straight away.
    picks = await client.post(
        f"/api/v1/plans/{plan['id']}/recommendations", headers=as_user("review-subject"), json={}
    )
    assert picks.status_code == 200, picks.text
    assert picks.json()["data"]["candidates"]

    # Once the sample is decided, the next sign-in starts a fresh one.
    async with SessionFactory() as session:
        stored = await session.get(Plan, plan["id"])
        assert stored is not None
        stored.status = "finalized"
        await session.commit()
    await client.post("/api/v1/review-sign-in", json=body)
    plans = (await client.get("/api/v1/plans", headers=as_user("review-subject"))).json()["data"]
    assert len(plans) == 2


async def test_review_sign_in_creates_the_user_then_issues_a_link(monkeypatch) -> None:
    import httpx
    from pydantic import SecretStr

    from tableus import review

    settings = get_settings()
    monkeypatch.setattr(settings, "supabase_url", "https://example.supabase.co")
    monkeypatch.setattr(settings, "supabase_service_role_key", SecretStr("service"))
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        if request.url.path.endswith("/admin/users"):
            return httpx.Response(422, json={"error_code": "email_exists"})
        return httpx.Response(200, json={"id": "user-1", "hashed_token": "hash-1"})

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        review.httpx, "AsyncClient",
        lambda **kwargs: real_client(transport=httpx.MockTransport(handler), **kwargs),
    )
    assert await review.issue_sign_in("review@example.com") == ("user-1", "hash-1")
    assert [request.url.path for request in seen] == [
        "/auth/v1/admin/users", "/auth/v1/admin/generate_link"
    ]
    assert seen[1].headers["Authorization"] == "Bearer service"


async def test_members_leave_and_the_organizer_role_moves_on(client: AsyncClient) -> None:
    await new_profile(client, "leaver-a", "Ana")
    await new_profile(client, "leaver-b", "Bo")
    created = await new_plan(client, "leaver-a")
    plan_id = created["plan"]["id"]
    await join(client, created, "leaver-b")
    await join(client, created, "demo-guest")

    left = await client.post(f"/api/v1/plans/{plan_id}/leave", headers=as_user("demo-guest"))
    assert left.status_code == 200
    assert (await client.get(f"/api/v1/plans/{plan_id}", headers=as_user("demo-guest"))).status_code == 403

    # The organizer leaving hands the plan to the next person who joined.
    await client.post(f"/api/v1/plans/{plan_id}/leave", headers=as_user("leaver-a"))
    plan = (await client.get(f"/api/v1/plans/{plan_id}", headers=as_user("leaver-b"))).json()["data"]
    assert plan["organizer_id"] == "leaver-b"
    assert [person["profile_id"] for person in plan["participants"]] == ["leaver-b"]

    # The last person out deletes it.
    await client.post(f"/api/v1/plans/{plan_id}/leave", headers=as_user("leaver-b"))
    async with SessionFactory() as session:
        assert await session.get(Plan, plan_id) is None


async def test_organizer_removes_someone_and_the_link_changes(client: AsyncClient) -> None:
    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    await join(client, created, "demo-guest")
    picks = await client.post(
        f"/api/v1/plans/{plan_id}/recommendations", headers=as_user("demo-organizer"), json={}
    )
    ranking = [item["id"] for item in picks.json()["data"]["candidates"][:3]]
    voted = await client.put(
        f"/api/v1/plans/{plan_id}/vote", headers=as_user("demo-guest"), json={"ranking": ranking}
    )
    assert voted.status_code == 200

    url = f"/api/v1/plans/{plan_id}/participants/demo-guest"
    assert (await client.delete(url, headers=as_user("demo-guest"))).status_code == 403
    removed = await client.delete(url, headers=as_user("demo-organizer"))
    assert removed.status_code == 200, removed.text
    plan = removed.json()["data"]
    assert [person["profile_id"] for person in plan["participants"]] == ["demo-organizer"]
    assert all(item["vote_score"] == 0 for item in plan["candidates"])
    assert plan["share_token"] != created["share_token"]

    stale = await client.post(
        f"/api/v1/plans/{plan_id}/join", headers=as_user("demo-guest"),
        json={"share_token": created["share_token"]},
    )
    assert stale.status_code == 404
    self_remove = await client.delete(
        f"/api/v1/plans/{plan_id}/participants/demo-organizer", headers=as_user("demo-organizer")
    )
    assert self_remove.status_code == 422


async def test_only_members_can_report_a_plan(client: AsyncClient) -> None:
    from tableus.models import Report

    created = await new_plan(client)
    plan_id = created["plan"]["id"]
    body = {"reason": "offensive_content", "details": "  rude plan name  "}
    outsider = await client.post(
        f"/api/v1/plans/{plan_id}/reports", headers=as_user("demo-guest"), json=body
    )
    assert outsider.status_code == 403
    bad = await client.post(
        f"/api/v1/plans/{plan_id}/reports", headers=as_user("demo-organizer"),
        json={"reason": "nope"},
    )
    assert bad.status_code == 422
    reported = await client.post(
        f"/api/v1/plans/{plan_id}/reports", headers=as_user("demo-organizer"), json=body
    )
    assert reported.json()["data"] == {"reported": True}
    # On Postgres the API role may only insert reports, so read them back as the
    # owner role. SQLite has no roles and its in-memory database is per engine.
    settings = get_settings()
    owner = create_async_engine(settings.migration_sqlalchemy_url) if settings.migration_database_url else None
    try:
        sessions = async_sessionmaker(owner) if owner else SessionFactory
        async with sessions() as session:
            stored = (await session.scalars(select(Report).where(Report.plan_id == plan_id))).all()
    finally:
        if owner:
            await owner.dispose()
    assert [(item.reason, item.details) for item in stored] == [("offensive_content", "rude plan name")]
