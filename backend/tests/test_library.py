import uuid

from httpx import AsyncClient

from tests.test_api import as_user, client, database, join, new_plan, new_profile

__all__ = ["client", "database"]


async def people(client: AsyncClient, *names: str) -> list[str]:
    ids = []
    for name in names:
        user_id = f"{name.lower()}-{uuid.uuid4().hex[:8]}"
        await new_profile(client, user_id, name)
        ids.append(user_id)
    return ids


async def decided_plan(client: AsyncClient, organizer: str, *guests: str) -> list[dict]:
    created = await new_plan(client, organizer)
    plan_id = created["plan"]["id"]
    for guest in guests:
        await join(client, created, guest)
    generated = await client.post(
        f"/api/v1/plans/{plan_id}/recommendations", headers=as_user(organizer), json={}
    )
    candidates = generated.json()["data"]["candidates"]
    finalized = await client.post(
        f"/api/v1/plans/{plan_id}/finalize",
        headers=as_user(organizer),
        json={"candidate_id": candidates[0]["id"]},
    )
    assert finalized.status_code == 200, finalized.text
    return candidates


async def test_places_remember_where_the_group_ate_and_what_was_saved(
    client: AsyncClient,
) -> None:
    ana, ben = await people(client, "Ana", "Ben")
    empty = await client.get("/api/v1/me/places", headers=as_user(ben))
    assert empty.json()["data"] == {"been": [], "saved": []}

    candidates = await decided_plan(client, ana, ben)
    winner, other = candidates[0]["place"]["place_id"], candidates[1]["place"]["place_id"]

    rated = await client.put(
        f"/api/v1/me/places/{winner}", headers=as_user(ben), json={"would_return": True}
    )
    assert rated.json()["data"] == {"place_id": winner, "saved": False, "would_return": True}
    saved = await client.put(f"/api/v1/me/places/{other}", headers=as_user(ben), json={"saved": True})
    assert saved.json()["data"]["saved"] is True

    places = (await client.get("/api/v1/me/places", headers=as_user(ben))).json()["data"]
    assert [item["place"]["place_id"] for item in places["been"]] == [winner]
    assert places["been"][0]["would_return"] is True
    assert places["been"][0]["plan_title"] == "Friday dinner"
    assert [item["place"]["place_id"] for item in places["saved"]] == [other]

    # Each person's answers are their own.
    theirs = (await client.get("/api/v1/me/places", headers=as_user(ana))).json()["data"]
    assert theirs["been"][0]["would_return"] is None
    assert theirs["saved"] == []

    cleared = await client.put(
        f"/api/v1/me/places/{winner}", headers=as_user(ben), json={"clear_rating": True}
    )
    assert cleared.json()["data"]["would_return"] is None


async def test_only_places_from_your_plans_can_be_saved(client: AsyncClient) -> None:
    ana, stranger = await people(client, "Ana", "Stranger")
    candidates = await decided_plan(client, ana)
    place_id = candidates[0]["place"]["place_id"]
    outsider = await client.put(
        f"/api/v1/me/places/{place_id}", headers=as_user(stranger), json={"saved": True}
    )
    assert outsider.status_code == 404
    made_up = await client.put(
        "/api/v1/me/places/not-a-real-place", headers=as_user(ana), json={"saved": True}
    )
    assert made_up.status_code == 404


async def test_crews_group_plans_by_who_was_there_and_can_plan_again(
    client: AsyncClient,
) -> None:
    ana, ben, stranger = await people(client, "Ana", "Ben", "Stranger")
    await decided_plan(client, ana, ben)
    await decided_plan(client, ana, ben)
    await new_plan(client, ana)

    crews = (await client.get("/api/v1/me/crews", headers=as_user(ana))).json()["data"]
    assert len(crews) == 1
    assert crews[0]["plan_count"] == 2
    assert crews[0]["members"] == [{"profile_id": ben, "display_name": "Ben"}]

    stats = (await client.get("/api/v1/me/stats", headers=as_user(ana))).json()["data"]
    assert stats["dinners_decided"] == 2
    assert stats["crews"] == 1
    assert stats["places_tried"] >= 1

    # Planning again never adds anyone; the crew joins through the usual invite link.
    again = await new_plan(client, ana, invite_profile_ids=[ben, stranger])
    joined = {person["profile_id"] for person in again["plan"]["participants"]}
    assert joined == {ana}


async def test_a_saved_place_can_be_removed_after_leaving_its_plan(client: AsyncClient) -> None:
    ana, ben = await people(client, "Ana", "Ben")
    created = await new_plan(client, ana)
    plan_id = created["plan"]["id"]
    await join(client, created, ben)
    generated = await client.post(
        f"/api/v1/plans/{plan_id}/recommendations", headers=as_user(ana), json={}
    )
    place_id = generated.json()["data"]["candidates"][0]["place"]["place_id"]
    await client.put(f"/api/v1/me/places/{place_id}", headers=as_user(ben), json={"saved": True})
    left = await client.post(f"/api/v1/plans/{plan_id}/leave", headers=as_user(ben))
    assert left.status_code == 200, left.text

    removed = await client.put(
        f"/api/v1/me/places/{place_id}", headers=as_user(ben), json={"saved": False}
    )
    assert removed.status_code == 200, removed.text
    assert removed.json()["data"]["saved"] is False
