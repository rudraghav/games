"""Friends at a party in one Last Local run. No game, relay or real credential is used."""

import time

import httpx
import pytest
from room_helpers import linked_player, user_of
from test_party_voice import provider as provider
from test_party_voice import verify
from test_private_party import client as client
from test_private_party import configure, join, pulse
from test_private_party import database as database
from test_private_party import house as house

from app.models import Member, Room
from app.rooms import voice
from app.settings import settings


@pytest.fixture
def night(client, house, provider, monkeypatch):
    monkeypatch.setattr(settings(), "party_coop_enabled", True)
    # Runs need no voice, no camera and no confirmed age.
    monkeypatch.setattr(settings(), "party_voice_enabled", False)
    host, room, path = house
    guests = [linked_player(client) for _ in range(4)]
    assert configure(client, path, host).status_code == 200
    for guest in guests:
        assert join(client, guest, room["code"]).status_code == 200
    for who in (host, *guests):
        assert pulse(client, path, who).status_code == 200
    return path, host, *guests


def act(client, path, who, action, zone="garden", **more):
    return client.post(
        path + "/party/run", headers=who, json={"zone": zone, "action": action, **more},
    )


def team(client, path, host, *guests):
    grants = [act(client, path, host, "open").json()]
    grants += [act(client, path, who, "join", run_id=grants[0]["run"]["id"]).json() for who in guests]
    return grants[0]["run"]["id"], grants


def runs(client, path, who):
    return pulse(client, path, who).json()["runs"]


def names_of(entry):
    return [seat["user_id"] for seat in entry["seats"]]


def test_friends_gather_in_one_run_and_each_gets_a_pass_for_data_only(client, night, provider):
    path, ravi, mira, tara, *_ = night
    run_id, (first, second) = team(client, path, ravi, mira)
    assert set(first) == {"url", "token", "link", "run"}
    passes = [verify(grant["token"]) for grant in (first, second)]
    for grant, claims in zip((first, second), passes, strict=True):
        video = claims["video"]
        assert claims["sub"] == grant["link"]
        assert 0 < claims["exp"] - time.time() <= 61
        assert video["canPublishData"] is True and video["canPublish"] is False
        assert video["canUpdateOwnMetadata"] is False
        assert not any(video.get(k) for k in ("roomAdmin", "roomCreate", "roomList", "roomRecord"))
        assert user_of(ravi) not in str(claims) and path.split("/")[-1] not in str(claims)
    # One channel for the team, and it is not a voice channel.
    room_id = path.split("/")[-1]
    assert passes[0]["video"]["room"] == passes[1]["video"]["room"] != voice._room(room_id, "garden")
    assert first["link"] != second["link"]
    seen = runs(client, path, mira)
    assert [names_of(entry) for entry in seen] == [[user_of(ravi), user_of(mira)]]
    assert [seat["link"] for seat in seen[0]["seats"]] == [first["link"], second["link"]]
    # Someone else at the party sees who is playing, and no channel names.
    [other] = runs(client, path, tara)
    assert names_of(other) == [user_of(ravi), user_of(mira)] and other["playing"] is False
    assert [seat["link"] for seat in other["seats"]] == [None, None]
    assert not provider


def test_the_host_says_when_a_run_is_on(client, night):
    path, ravi, mira, tara, *_ = night
    run_id, _ = team(client, path, ravi, mira)
    assert act(client, path, mira, "play", run_id=run_id).status_code == 409
    for _ in range(2):
        response = act(client, path, ravi, "play", run_id=run_id)
        assert response.status_code == 200 and response.json() is None
    assert runs(client, path, tara)[0]["playing"] is True
    # A friend may take a free place now and play the next run.
    assert act(client, path, tara, "join", run_id=run_id).status_code == 200
    assert act(client, path, ravi, "rest", run_id=run_id).status_code == 200
    assert runs(client, path, tara)[0]["playing"] is False


def test_a_team_is_at_most_four_and_a_person_is_in_one_team(client, night, provider):
    path, ravi, mira, tara, devi, omar = night
    run_id, grants = team(client, path, ravi, mira, tara, devi)
    full = act(client, path, omar, "join", run_id=run_id)
    assert full.status_code == 409 and full.json()["detail"] == "That team is full. Start another one."
    # Starting your own run leaves the one you were in, and its pass stops working.
    other = act(client, path, devi, "open").json()
    assert provider == [(verify(grants[3]["token"])["video"]["room"], grants[3]["link"])]
    assert [names_of(entry) for entry in runs(client, path, omar)] == [
        [user_of(ravi), user_of(mira), user_of(tara)], [user_of(devi)],
    ]
    # Opening the run again in another tab moves the place to that tab.
    again = act(client, path, mira, "join", run_id=run_id).json()
    assert again["link"] != grants[1]["link"] and provider[-1][1] == grants[1]["link"]
    assert act(client, path, omar, "join", run_id=other["run"]["id"]).status_code == 200


def test_leaving_needs_the_current_pass_and_the_host_ends_the_run(client, night, provider):
    path, ravi, mira, tara, *_ = night
    run_id, grants = team(client, path, ravi, mira, tara)
    fresh = act(client, path, mira, "join", run_id=run_id).json()
    provider.clear()
    old = act(client, path, mira, "leave", run_id=run_id, link=grants[1]["link"])
    assert old.status_code == 200 and not provider
    assert user_of(mira) in names_of(runs(client, path, ravi)[0])
    # Nobody can hand back a pass that is not theirs.
    act(client, path, mira, "leave", run_id=run_id, link=grants[2]["link"])
    assert not provider
    act(client, path, mira, "leave", run_id=run_id, link=fresh["link"])
    assert [link for _, link in provider] == [fresh["link"]]
    act(client, path, ravi, "leave", run_id=run_id, link=grants[0]["link"])
    assert {link for _, link in provider[1:]} == {grants[0]["link"], grants[2]["link"]}
    assert runs(client, path, tara) == []
    assert act(client, path, tara, "join", run_id=run_id).status_code == 409


@pytest.mark.parametrize("action", ["leave", "kick", "ban"])
def test_leaving_the_party_leaves_the_run(client, night, provider, action):
    path, ravi, mira, tara, *_ = night
    _, grants = team(client, path, tara, mira)
    if action == "leave":
        assert client.post(path + "/leave", headers=mira).status_code == 200
    else:
        assert client.delete(
            path + "/members/" + user_of(mira), headers=ravi, params={"ban": action == "ban"},
        ).status_code == 200
    assert [link for _, link in provider] == [grants[1]["link"]]
    assert [names_of(entry) for entry in runs(client, path, ravi)] == [[user_of(tara)]]


def test_a_block_parts_two_players_and_never_says_why(client, night, provider):
    path, ravi, mira, tara, devi, _ = night
    run_id, grants = team(client, path, mira, tara, devi)

    def block(who, target):
        assert client.post(
            "/v1/lounge/blocks", headers=who, json={"user_id": user_of(target)},
        ).status_code == 200

    block(tara, devi)
    assert [link for _, link in provider] == [grants[2]["link"]]
    refused = act(client, path, devi, "join", run_id=run_id)
    assert refused.json()["detail"] == "That team is full. Start another one."
    assert runs(client, path, devi) == []
    assert [names_of(entry) for entry in runs(client, path, ravi)] == [[user_of(mira), user_of(tara)]]
    # A block against the host ends the run for that player only.
    block(tara, mira)
    assert [names_of(entry) for entry in runs(client, path, ravi)] == [[user_of(mira)]]


def test_a_ban_from_the_space_ends_the_run_the_person_hosts(client, night, provider, monkeypatch):
    path, ravi, mira, tara, *_ = night
    team(client, path, mira, tara)
    monkeypatch.setattr(settings(), "lounge_owner_id", user_of(ravi))
    assert client.post(
        "/v1/lounge/zones/garden/bans", headers=ravi, json={"user_id": user_of(mira)},
    ).status_code == 200
    assert len(provider) == 2 and runs(client, path, tara) == []


@pytest.mark.parametrize("zone", ["reef", None])
def test_moving_or_ending_the_party_ends_every_run(client, night, provider, database, zone):
    path, ravi, mira, tara, devi, _ = night
    team(client, path, ravi, mira)
    team(client, path, tara, devi)
    assert configure(client, path, ravi, zone).status_code == 200
    assert len(provider) == 4
    with database() as session:
        assert session.get(Room, path.split("/")[-1]).arcade_runs == []


def test_a_locked_phone_keeps_its_place_and_a_lost_host_does_not(client, night, provider, database):
    path, ravi, mira, tara, *_ = night
    run_id, _ = team(client, path, mira, tara)

    def seen(who, ago):
        with database.begin() as session:
            session.get(Member, (path.split("/")[-1], user_of(who))).seen_at = time.time() - ago

    seen(mira, 60)
    assert names_of(runs(client, path, ravi)[0])[0] == user_of(mira)
    seen(tara, 95)
    assert names_of(runs(client, path, ravi)[0]) == [user_of(mira)]
    seen(mira, 95)
    # Looking changes nothing. The next change clears the empty run away.
    assert runs(client, path, ravi) == [] and not provider
    assert act(client, path, ravi, "open").status_code == 200
    assert len(provider) == 2


def test_the_switch_the_relay_and_the_request_are_all_checked(client, night, monkeypatch):
    path, ravi, mira, *_ = night
    run_id, grants = team(client, path, ravi, mira)
    stranger = linked_player(client)
    assert act(client, path, stranger, "join", run_id=run_id).status_code == 404
    for body in (
        {"action": "open", "run_id": run_id}, {"action": "join"},
        {"action": "leave", "run_id": run_id}, {"action": "play", "run_id": run_id, "link": run_id},
        {"action": "win", "run_id": run_id},
    ):
        assert act(client, path, ravi, **body).status_code == 422
    assert pulse(client, path, mira).json()["runs_available"] is True
    monkeypatch.setattr(settings(), "party_coop_enabled", False)
    assert pulse(client, path, mira).json()["runs_available"] is False
    assert act(client, path, mira, "open").status_code == 409
    # Switching the feature off never traps anyone in a run.
    left = act(client, path, mira, "leave", run_id=run_id, link=grants[1]["link"])
    assert left.status_code == 200
    monkeypatch.setattr(settings(), "party_coop_enabled", True)
    monkeypatch.setattr(settings(), "livekit_url", "wss://relay.example.com")
    assert act(client, path, mira, "open").status_code == 409


def test_a_relay_that_cannot_be_reached_never_keeps_someone_in(client, night, monkeypatch):
    path, ravi, mira, *_ = night
    run_id, grants = team(client, path, ravi, mira)

    def timeout(*args, **kwargs):
        raise httpx.TimeoutException("Cannot reach the relay")

    monkeypatch.setattr(httpx, "post", timeout)
    left = act(client, path, mira, "leave", run_id=run_id, link=grants[1]["link"])
    assert left.status_code == 200
    assert names_of(runs(client, path, ravi)[0]) == [user_of(ravi)]
