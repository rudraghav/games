"""Reach mid-game UI scenarios through legal engine actions, never reshaped hands."""

import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from uuid import NAMESPACE_DNS, uuid5

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.bots import choose_action, observe_view
from app.core.contracts import Action
from app.games.registry import ENGINES
from app.rooms.schemas import MemberView, RoomView

TARGET = ROOT / "apps/web/src/stories/generated/midgame-scenarios.ts"
REPORT = ROOT / "docs/evidence/crowded-actions-2026-11-02/midgame-coverage.json"
NAMES = ["Alexandra with a rather long name", "Dev", "Mira", "Sam", "Noor", "Alex", "Jules", "Kai", "Robin", "Ari",
         "Priya", "Tomás", "Lena", "Omar", "Yuki", "Bea", "Femi", "Ines", "Ravi", "Zoe"]
INTERESTING = {"pay", "no", "choose", "keep", "give", "settle_debt", "rearrange", "challenge",
               "split", "double", "sideshow", "accept", "declare", "graduate", "promote", "capture",
               "swap", "reveal", "stop", "last_chance", "crab_card", "steal", "place", "freeze", "flip_three"}


CAUGHT = ["catch a missed UNO", "a seat misses its next turn"]
DRAWN = "play the card just drawn"
UNO_RULES = [
    ("uno", 4, 1, True, ["stack on a draw penalty", "draw the penalty", DRAWN, *CAUGHT]),
    ("uno", 2, 1, False, ["draw the penalty", DRAWN, *CAUGHT]),
    ("uno-no-mercy", 4, 2, True, ["stack on a draw penalty", "draw the penalty", DRAWN, *CAUGHT]),
    ("uno-no-mercy", 3, 2, False, ["draw the penalty", DRAWN, *CAUGHT]),
]


def santa_plan(crowded):
    """Secret Santa has no bot: one organiser's scripted evening, as (action, label).

    A labelled step is captured as a scenario showing the table just before it.
    Every name, place and amount here is invented for the preview.
    """
    names = ["Asha", "Ben", "Chen", "Dara", "Eli"]
    pairs, groups = [("p1", ["p2"])], [("Flat 2", ["p3", "p4"])]
    title, place, budget = "Office Secret Santa", "The Crown, upstairs room", "£15"
    if crowded:
        names += ["Alexandra Featherstonehaugh-Li", "Farid", "Grace", "Hana", "Ines", "Jo", "Kofi"]
        pairs.append(("p7", ["p8", "p9"]))
        groups.append(("The Okafor household", ["p10", "p11", "p12"]))
        title, place = "Maple Street neighbours' gift swap", "Community hall, 14 Maple Street (side door)"
        budget = "About £20, nothing breakable"
    last, others = f"p{len(names)}", [f"p{i}" for i in range(1, len(names))]
    plan = [(Action(type="add_name", choice=name), "too few people" if i == 2 and not crowded else None)
            for i, name in enumerate(names)]
    plan += [(Action(type="set_exclusions", target=person, cards=barred), None) for person, barred in pairs]
    for index, (label, members) in enumerate(groups, 1):
        plan += [(Action(type="add_group", choice=label), None),
                 (Action(type="set_group", target=f"g{index}", cards=members), None)]
    plan += [
        (Action(type="set_title", choice=title), None),
        # 18 December 2026, counted in days from 1 January 2020.
        (Action(type="set_day", amount=2543), None),
        (Action(type="set_location", choice=place), None),
        (Action(type="set_budget", choice=budget), None),
        # One person barred from everyone, then put right: the table explains why it cannot draw.
        (Action(type="set_exclusions", target=last, cards=others), None),
        (Action(type="set_exclusions", target=last, cards=[]), "cannot draw yet"),
        (Action(type="draw"), "ready to draw"),
        (Action(type="reveal", target="p1"), "links to share"),
        (Action(type="hide"), "showing one name"),
        (Action(type="reveal", target="p3"), None),
        (Action(type="hide"), None),
        (Action(type="finish"), "some names seen"),
    ]
    return plan


def inventory(game, s):
    """Physical-card inventory, independent of each engine's projection."""
    if game.startswith("uno") or game.startswith("deal"):
        cards = s["deck"] + s["discard"] + sum(s["hands"].values(), [])
        if game.startswith("deal"):
            cards += sum(s["banks"].values(), [])
            cards += [c for groups in s["properties"].values() for group in groups.values() for c in group]
            if s["gift"]:
                cards.append(s["gift"]["card"])
        return Counter(cards)
    if game == "holdem":
        return Counter(s["deck"] + s["board"] + s["burn"] + [c for p in s["players"].values() for c in p["cards"]])
    if game == "teen-patti":
        return Counter(s["deck"] + [c for p in s["players"].values() for c in p["cards"]])
    if game == "blackjack":
        return Counter(s["deck"] + s["dealer"] + [c for p in s["players"].values() for hand in p["hands"] for c in hand["cards"]])
    if game == "rummy":
        return Counter(s["deck"] + s["discard"] + [s["cut"]] + sum(s["hands"].values(), []))
    if game == "skyjo":
        return Counter(s["deck"] + s["discard"] + ([s["drawn"]] if s["drawn"] else []) + [c for grid in s["grids"].values() for c in grid if c])
    if game == "shithead":
        return Counter(s["deck"] + s["pile"] + s["burned"] + sum(s["hands"].values(), []) + sum(s["face_up"].values(), []) + [c for grid in s["face_down"].values() for c in grid if c])
    if game == "flip-7":
        return Counter(s["deck"] + s["discard"] + sum(s["table"].values(), []))
    if game == "trio":
        return Counter([c for c in s["table"] if c] + sum(s["hands"].values(), []) + sum(s["trios"].values(), []) + ([r["card"] for r in s["reveals"] if r["owner"] != "table"] if s["phase"] == "revealing" or s.get("failed") else []))
    if game == "sea-salt-paper":
        return Counter(s["deck"] + s["draft"] + sum(s["piles"], []) + sum(s["hands"].values(), []) + sum(s["played"].values(), []))
    if game == "the-gang":
        return Counter(s["deck"] + s["board"] + sum(s["hands"].values(), []))
    if game == "azul":
        return Counter(s["bag"] + s["discard"] + s["center"] + s["draft"] + sum(s["factories"], []) + [c for lines in s["lines"].values() for line in lines for c in line] + [c for wall in s["wall"].values() for row in wall for c in row if c] + [c for floor in s["floor"].values() for c in floor if c != "first"])
    if game == "tarot":
        return Counter(s["deck"])
    if game == "bluff":
        return Counter(s["pile"] + s["discarded"] + sum(s["hands"].values(), []))
    return None


def visible_cards(value):
    if isinstance(value, dict):
        if "id" in value and "label" in value and "value" in value:
            yield value["id"]
        for child in value.values():
            yield from visible_cards(child)
    elif isinstance(value, list):
        for child in value:
            yield from visible_cards(child)


def actor_for(engine, state, players):
    actor = engine.project_view(state, players[0]).current_player
    if engine.manifest.id.startswith("uno"):
        actor = next((p for p in players if any(o.action.type == "uno" for o in engine.legal_actions(state, p))), actor)
    if actor is None or not engine.legal_actions(state, actor):
        actor = next(p for p in players if engine.legal_actions(state, p))
    return actor


def project(engine, state, viewer, players):
    view = engine.project_view(state, viewer)
    data = view.model_dump(mode="json")
    shown = set(visible_cards(data))
    hidden_stock = set(state.get("deck", []))
    if engine.manifest.id == "tarot":
        hidden_stock = {card for index, card in enumerate(state["deck"]) if index not in state["picks"]}
    if engine.manifest.id == "blackjack" and state["phase"] != "finished":
        hidden_stock.update(state["dealer"][1:])
    if engine.manifest.id == "skyjo":
        hidden_stock.update(card for player in players for slot, card in enumerate(state["grids"][player])
                            if card and not state["revealed"][player][slot])
    if engine.manifest.id == "shithead":
        hidden_stock.update(card for player in players for card in state["face_down"][player] if card)
    if engine.manifest.id == "bluff":
        # Face-down piles stay hidden; a call turns over its one play and nothing under it.
        called = state["last"]["cards"] if state["phase"] == "reveal" else []
        hidden_stock.update(state["discarded"])
        hidden_stock.update(card for card in state["pile"] if card not in called)
    assert not shown.intersection(hidden_stock), f"Stock identity leaked: {engine.manifest.id}"
    # Other players' genuinely private cards may not occur as CardViews. A
    # public showdown/reveal is allowed only when that player's own public list
    # already names it. This also allows Sea Salt & Paper's protected hands.
    for player in players:
        if player == viewer:
            continue
        public = next(p for p in view.players if p.id == player)
        allowed = {c.id for c in public.cards if c}
        allowed.update(c.id for c in public.bank)
        for group in public.properties.values():
            allowed.update(c.id for c in group)
        private = state.get("hands", {}).get(player, [])
        if engine.manifest.id in {"holdem", "teen-patti"}:
            private = state["players"][player]["cards"]
        if engine.manifest.id == "blackjack":
            private = [card for hand in state["players"][player]["hands"] for card in hand["cards"]]
        # Trio hand-end reveals are separately, deliberately public.
        if engine.manifest.id == "trio":
            allowed.update(r["card"] for r in state["reveals"])
        if engine.manifest.id == "shithead":
            # A failed hidden flip is shown to the table before it is taken
            # into the player's hand. Its announced identity remains public.
            allowed.update(visible_cards(data["detail"].get("last_play")))
        if engine.manifest.id == "twenty-nine" and state.get("revealed") and state.get("trump_card"):
            # 29's set-aside trump is turned face up at the reveal and goes back into
            # the bidder's hand: everyone knows that one card is there. Nothing else is.
            allowed.add(state["trump_card"])
        if private and all(isinstance(card, str) for card in private):
            assert not (set(private) - allowed).intersection(shown), f"Other hand leaked: {engine.manifest.id}"
    payload = json.dumps(data)
    assert not any(f'"{field}"' in payload for field in ("_shuffle_key", "_shuffle_nonce", "_stops", "_pockets"))
    if engine.manifest.id == "housie":
        # The call order and every other ticket stay in the saved state.
        assert '"bag"' not in payload and '"tickets"' not in payload, "Housie call order leaked"
        assert data["detail"]["called"] == state["called"], "Housie called numbers drifted"
    if engine.manifest.id == "liars-dice":
        # One dice list (the viewer's own) until a call puts every die on the table.
        assert payload.count('"dice"') == (1 if state["reveal"] is None else 2), "Dice leaked"
    if engine.manifest.id == "truth-or-dare":
        assert '"stock"' not in payload, "Undrawn prompts leaked"
    if engine.manifest.id == "quiz-night" and state["phase"] == "question":
        # Before a reveal: no correct index, no other seat's pick, no later question.
        assert '"picks"' not in payload and '"correct"' not in payload, "Quiz answer leaked"
        assert '"questions"' not in payload, "Quiz questions leaked"
    if engine.manifest.id == "secret-santa":
        # Who drew whom stays in the saved state; one recipient shows only while shown.
        assert '"assignment"' not in payload, "Secret Santa draw leaked"
        assert ("recipient_name" in payload) == bool(state["showing"]), "Secret Santa recipient leaked"
    return view


def room(engine, state, viewer, players, key, step, settings=None):
    return RoomView(
        id=str(uuid5(NAMESPACE_DNS, f"midgame-room-{key}")), name="Synthetic legal mid-game",
        code="MIDGAME1", game_id=engine.manifest.id, owner_id=players[0], capacity=len(players),
        settings=settings or {}, status="finished" if state["phase"] == "finished" else "playing", revision=step,
        match_id=str(uuid5(NAMESPACE_DNS, f"midgame-match-{key}")), match_version=step,
        paused=False, missing_players=[], messages=[],
        members=[MemberView(id=p, name=NAMES[i], avatar=i % 8, ready=True, seated=True,
                            connected=True, last_seen=0) for i, p in enumerate(players)],
        game=project(engine, state, viewer, players),
    ).model_dump(mode="json")


def generate():
    cases, runs = [], []

    def trajectory(game, seats, seed, *, supplemental=False, stress=False, target_type="split"):
        engine = ENGINES[game]
        players = [str(uuid5(NAMESPACE_DNS, f"midgame-player-{i}")) for i in range(seats)]
        state = engine.setup(players, {s.key: s.default for s in engine.manifest.settings}, seed=seed)
        initial = inventory(game, state)
        memory = {p: {"seed": f"midgame:{seed}:{p}"} for p in players}
        exercised = set()
        density_case, density_peak = None, 0
        seen, phases, action_types, offered_types, captured, peak = set(), set(), set(), set(), [], 0
        scripted = santa_plan(crowded=seed == 31) if game == "secret-santa" else []
        scripted_label = None
        for step in range(1, 4001):
            if state["phase"] == "finished" or game == "tarot" and state["phase"] == "reading":
                break
            actor = actor_for(engine, state, players)
            view = project(engine, state, actor, players)
            if game == "tarot":
                action = view.actions[0].action
            elif game == "secret-santa":
                action, scripted_label = scripted[step - 1]
            elif game in {"slots", "roulette"}:
                # Script only public bet choices. This exercises bets on zero,
                # another straight and outside bets across independent legal runs.
                choice = ("0", "black", "odd", "17", "low")[step - 1] if game == "roulette" else ""
                option = next(o for o in view.actions if o.action.choice == choice)
                action = option.action.model_copy(update={"amount": min(step, option.maximum)})
            else:
                decision = choose_action(view, actor, memory[actor])
                memory[actor] = decision.memory
                action = decision.action
            # Both strategies use only public legal options. They intentionally
            # reach complete betting streets, legal split hands and large hands.
            if game == "holdem":
                action = next((o.action for o in view.actions if o.action.type in {"check", "call"}), action)
            if game == "blackjack":
                action = next((o.action for o in view.actions if o.action.type == "split"), action)
            for kind in ["challenge", "rearrange"]:
                if kind not in exercised and any(option.action.type == kind for option in view.actions):
                    action = next(option.action for option in view.actions if option.action.type == kind)
                    exercised.add(kind)
                    break
            if stress:
                action = next((o.action for o in view.actions if o.action.type == "draw"),
                              next((o.action for o in view.actions if o.action.type == "pass"), action))
            if state.get("deck") == [] and stress:
                break
            phase = view.phase
            phases.add(phase)
            action_types.add(action.type)
            offered_types.update(option.action.type for option in view.actions)
            peak = max(peak, len(view.hand))
            classification = action.type if action.type in INTERESTING else "decision"
            if game == "tarot":
                classification = f"spread-{len(view.community)}"
            if game == "secret-santa":
                classification = scripted_label or "list edit"
            if game in {"roulette", "slots"} and step > 1:
                net = view.detail["history"][-1]["net"]
                classification = "after-win" if net > 0 else "after-loss"
                if view.detail["spins_remaining"] == 1:
                    classification += ":last-spin"
            if game == "housie":
                won = sum(bool(prize["winners"]) for prize in view.detail["prizes"])
                classification = f"{action.type}:{won}-won"
            if game == "liars-dice":
                classification = f"{action.type}:{len(view.detail['out'])}-out"
            if game == "bluff":
                classification = action.type + ("" if view.detail["rank"] else ":new-round")
            if game == "truth-or-dare":
                prompt = view.detail["prompt"]
                classification = action.type + (f":{prompt['kind']}" if prompt else "")
            if game == "quiz-night":
                question = view.detail["question"]
                classification = action.type + (":final" if question["double"] else "")
            if game == "teen-patti":
                classification += ":blind" if view.detail.get("blind") else ":seen"
            if game == "skyjo" and view.detail.get("finisher") and phase != "between_rounds":
                classification += ":final-turn"
            if game == "azul" and any(view.detail.get("floors", {}).values()):
                classification += ":occupied-floor"
            if any(option.action.type == "challenge" for option in view.actions):
                classification += ":challenge-available"
            if game == "the-gang":
                classification += f":{view.detail.get('street', 0)}"
            if game.startswith("deal") and action.type == "play":
                card = next((c for c in view.hand if c.id == action.card), None)
                classification += f":{card.effect if card else 'asset'}"
            if stress:
                classification = f"hand-{len(view.hand) // 10 if game == 'uno' else len(view.hand)}"
            if game in {"four-in-a-row", "reversi", "mancala", "boop"}:
                classification += ":" + ("early" if step < 8 else "middle" if step < 16 else "late")
            if game == "checkers":
                path = action.choice.split(":")
                capture = len(path) > 1 and abs(int(path[0]) // 8 - int(path[1]) // 8) > 1
                classification += ":" + ("multi-jump" if len(path) > 2 else "capture" if capture else "move")
                if any(card.subtitle == "King" for card in view.community):
                    classification += ":king"
            if game.startswith("deal") and view.detail.get("pending_action"):
                pending = view.detail["pending_action"]
                classification += ":" + pending["kind"] + (":blocked" if pending["blocked"] else "")
            signature = (phase, classification)
            after = engine.apply_action(state, actor, action)
            if initial is not None:
                assert inventory(game, after) == initial, f"Physical inventory drift: {game}/{seed}/{step}"
            # Retain a real crowded checkpoint in addition to phase-first cases.
            # The score reads only the current actor's authorized projection.
            density = 0
            if game == "trio":
                density = sum(card.suit == "empty" for card in view.community)
            elif game == "flip-7":
                density = max((len(player.cards) for player in view.players), default=0)
            elif game == "sea-salt-paper":
                density = max(len(view.hand), *(len(player.cards) for player in view.players))
            elif game == "gem-market":
                density = max((sum(len(cards) for cards in player.properties.values())
                               for player in view.players), default=0)
            if density > density_peak:
                density_peak = density
                key = f"{game}-{seats}-{seed}-{step}-crowded"
                density_case = {
                    "id": key, "game": game, "seats": seats, "seed": seed, "step": step,
                    "label": f"{engine.manifest.name} · {seats} players · {view.phase.replace('_', ' ')} · crowded {density}",
                    "selfId": actor, "focusCard": action.card if any(card.id == action.card for card in view.hand) else None,
                    "reachedBy": "legal engine actions from setup; peak visible collection checkpoint",
                    "room": room(engine, state, actor, players, key, step),
                    "next": {"action": action.model_dump(mode="json"), "game": project(engine, after, actor, players).model_dump(mode="json")},
                }
            limit = 18 if game.startswith("deal") else 3 if stress and game == "uno" else 6 if stress else 8
            worth_recording = step > 1 and signature not in seen and len(captured) < limit
            if stress:
                worth_recording = worth_recording and len(view.hand) >= 20
            if game == "secret-santa":
                worth_recording = worth_recording and scripted_label is not None
            if supplemental:
                worth_recording = (action.type == target_type or phase == target_type) and not captured
            if worth_recording:
                seen.add(signature)
                key = f"{game}-{seats}-{seed}-{step}"
                own = next(p for p in view.players if p.id == actor)
                selectable_cards = view.hand + own.bank + [c for group in own.properties.values() for c in group]
                focus = action.card if any(c.id == action.card for c in selectable_cards) else None
                cases.append({
                    "id": key, "game": game, "seats": seats, "seed": seed, "step": step,
                    "label": f"{engine.manifest.name} · {seats} players · {phase.replace('_', ' ')} · {classification.replace('_', ' ')}",
                    "selfId": actor, "focusCard": focus, "reachedBy": "legal engine actions from setup",
                    "room": room(engine, state, actor, players, key, step),
                    "next": {"action": action.model_dump(mode="json"), "game": project(engine, after, actor, players).model_dump(mode="json")},
                })
                captured.append(key)
            state = after
            if game in {"trio", "flip-7"}:
                for player in players:
                    memory[player] = observe_view(engine.project_view(state, player), player, memory[player])
            if supplemental and captured or stress and peak >= (40 if game == "uno" else 24):
                break
        else:
            raise AssertionError(f"Legal scenario playthrough exceeded bound: {game}/{seats}/{seed}")
        if not supplemental and not stress:
            assert captured, f"No reached mid-game scenario for {game}/{seats}"
            assert state["phase"] in {"finished", "reading"}, f"Unfinished scenario trajectory: {game}"
        if density_case:
            cases.append(density_case)
            captured.append(density_case["id"])
        runs.append({"game": game, "seats": seats, "seed": seed, "supplemental": supplemental,
                     "stress": stress, "steps": step - 1, "phases": sorted(phases),
                     "chosenActionTypes": sorted(action_types), "peakPrivateHand": peak,
                     "offeredActionTypes": sorted(offered_types),
                     "captured": len(captured), "finished": state["phase"] in {"finished", "reading"},
                     "physicalInventoryChecked": initial is not None})
        recorded = [case for case in cases if case["id"] in captured]
        runs[-1]["capturedPhases"] = sorted({case["room"]["game"]["phase"] for case in recorded})
        runs[-1]["capturedActionTypes"] = sorted({case["next"]["action"]["type"] for case in recorded})
        return bool(captured)

    def crowded_cards(game, seats, seed, minimum):
        """Bounded legal policies reach dense hands without rearranging the deck."""
        engine = ENGINES[game]
        players = [str(uuid5(NAMESPACE_DNS, f"midgame-player-{i}")) for i in range(seats)]
        state = engine.setup(players, {s.key: s.default for s in engine.manifest.settings}, seed=seed)
        initial = inventory(game, state)
        memory = {p: {"seed": f"density:{seed}:{p}"} for p in players}
        actions, phases = set(), set()
        for step in range(1, 601):
            if state["phase"] == "finished":
                break
            actor = actor_for(engine, state, players)
            view = project(engine, state, actor, players)
            decision = choose_action(view, actor, memory[actor])
            memory[actor] = decision.memory
            action = decision.action
            if game == "blackjack":
                action = next((o.action for o in view.actions if o.action.type == "split"),
                              next((o.action for o in view.actions if o.action.type == "hit"), action))
                size = max((len(hand["cards"]) for hand in view.detail["hands"]), default=0)
            else:
                if actor == players[0]:
                    action = next((o.action for o in view.actions if o.action.type == "pickup"), action)
                size = len(view.hand)
            actions.add(action.type)
            phases.add(view.phase)
            after = engine.apply_action(state, actor, action)
            assert inventory(game, after) == initial, f"Crowded inventory drift: {game}/{seed}/{step}"
            if size >= minimum:
                key = f"{game}-{seats}-{seed}-{step}-crowded"
                cases.append({
                    "id": key, "game": game, "seats": seats, "seed": seed, "step": step,
                    "label": f"{engine.manifest.name} · {seats} players · {view.phase} · crowded {size}",
                    "selfId": actor, "focusCard": action.card if any(card.id == action.card for card in view.hand) else None,
                    "reachedBy": "legal engine actions from setup; bounded public-action density policy",
                    "room": room(engine, state, actor, players, key, step),
                    "next": {"action": action.model_dump(mode="json"), "game": project(engine, after, actor, players).model_dump(mode="json")},
                })
                runs.append({"game": game, "seats": seats, "seed": seed, "supplemental": True,
                             "stress": True, "steps": step, "phases": sorted(phases),
                             "chosenActionTypes": sorted(actions), "peakVisibleHand": size,
                             "captured": 1, "finished": False, "physicalInventoryChecked": True,
                             "capturedPhases": [view.phase], "capturedActionTypes": [action.type]})
                return
            state = after
        raise AssertionError(f"Crowded legal trajectory failed its bounded target: {game}/{seats}/{seed}")

    def uno_rules(game, seats, seed, stacking, wanted):
        """Uno's stacking toggle and missed turns, from each seat that has to act on them.

        The bots play their ordinary public policy; every other time someone
        could be caught, the catcher is quicker than the UNO call.
        """
        engine = ENGINES[game]
        players = [str(uuid5(NAMESPACE_DNS, f"midgame-player-{i}")) for i in range(seats)]
        settings = {s.key: s.default for s in engine.manifest.settings} | {"stack_draws": stacking}
        state = engine.setup(players, settings, seed=seed)
        initial = inventory(game, state)
        memory = {p: {"seed": f"rules:{seed}:{p}"} for p in players}
        found, chances = {}, 0
        for step in range(1, 3001):
            if state["phase"] == "finished" or len(found) == len(wanted):
                break
            actor = actor_for(engine, state, players)
            catchers = [p for p in players
                        if any(o.action.type == "catch_uno" for o in engine.legal_actions(state, p))]
            if catchers:
                chances += 1
                actor = catchers[0] if chances % 2 else actor
            view = project(engine, state, actor, players)
            decision = choose_action(view, actor, memory[actor])
            memory[actor] = decision.memory
            action = decision.action
            after = engine.apply_action(state, actor, action)
            assert inventory(game, after) == initial, f"Uno rules inventory drift: {game}/{seed}/{step}"
            detail = view.detail
            mine = view.current_player == actor
            kind = None
            if action.type == "catch_uno":
                kind = "catch a missed UNO"
            elif mine and detail["penalty"] and action.type == "play":
                kind = "stack on a draw penalty"
            elif mine and detail["penalty"] and action.type == "draw" and len(view.hand) <= 12 and any(
                    card.value.startswith("+") for card in view.hand):
                kind = "draw the penalty"
            elif mine and action.type == "play" and action.card in detail["you_drew"] and len(view.hand) <= 12:
                kind = "play the card just drawn"
            elif mine and detail["missing_turn"] and action.type == "play" and not detail["penalty"]:
                kind = "a seat misses its next turn"
            if kind in wanted and kind not in found:
                key = f"{game}-{seats}-{seed}-{step}-rules"
                found[kind] = key
                cases.append({
                    "id": key, "game": game, "seats": seats, "seed": seed, "step": step,
                    "label": f"{engine.manifest.name} · {seats} players · stacking {'on' if stacking else 'off'} · {kind}",
                    "selfId": actor, "focusCard": action.card if any(card.id == action.card for card in view.hand) else None,
                    "reachedBy": "legal engine actions from setup; public bot policy, with every other missed UNO caught",
                    "room": room(engine, state, actor, players, key, step, settings),
                    "next": {"action": action.model_dump(mode="json"), "game": project(engine, after, actor, players).model_dump(mode="json")},
                })
            state = after
        assert set(found) == set(wanted), f"Uno rules scenario missing: {game}/{seats}/{seed}: {sorted(set(wanted) - set(found))}"
        runs.append({"game": game, "seats": seats, "seed": seed, "supplemental": True, "stress": False,
                     "steps": step, "stacking": stacking, "captured": len(found), "capturedRules": sorted(found),
                     "finished": state["phase"] == "finished", "physicalInventoryChecked": True})

    for game, engine in ENGINES.items():
        for maximum in (False, True):
            seats = engine.manifest.max_players if maximum else engine.manifest.min_players
            trajectory(game, seats, 31 if maximum else 17)
    if not any(case["game"] == "blackjack" and case["next"]["action"]["type"] == "split" for case in cases):
        for seed in range(1, 61):
            if trajectory("blackjack", 1, seed, supplemental=True):
                break
        else:
            raise AssertionError("No legal Blackjack split found in the bounded seed search")
    if not any(case["game"] == "blackjack" and case["room"]["game"]["phase"] == "insurance" for case in cases):
        for seed in range(1, 61):
            if trajectory("blackjack", 1, seed, supplemental=True, target_type="insurance"):
                break
        else:
            raise AssertionError("No legal Blackjack insurance decision found in the seed search")
    trajectory("uno", 2, 11, stress=True)
    trajectory("uno-no-mercy", 2, 11, stress=True)
    # Seeds found by a bounded 1..80 search with the same public-only policies.
    # Pin the known trajectories so ordinary verification does not repeat a search.
    for game, seats, seed, minimum in [("blackjack", 1, 11, 5), ("blackjack", 7, 5, 5),
                                       ("shithead", 2, 1, 20), ("shithead", 5, 1, 20)]:
        crowded_cards(game, seats, seed, minimum)
    # Both Uno editions under each "Stack draw cards" choice. Seeds found by a bounded
    # 1..60 search with the same public-only policy, then pinned.
    for game, seats, seed, stacking, wanted in UNO_RULES:
        uno_rules(game, seats, seed, stacking, wanted)
    coverage = {"kind": "Legally reached engine projections, not saved API rooms", "games": len(ENGINES),
                "scenarios": len(cases), "runs": runs,
                "limits": ["Only generated legal trajectories are claimed; no guarantee that every rare action appears.",
                           "Existing targeted Deal scenarios separately cover forced swaps and counter-counter chains.",
                           "Saved HTTP rooms and refresh are checked by fullmatches.spec.ts with GAMES_MIDGAME=1."]}
    return cases, coverage


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    cases, coverage = generate()
    content = ('import type { components } from "@games/api-client/wire";\n'
               'export interface MidgameScenario { id: string; game: string; seats: number; seed: number; step: number; label: string; selfId: string; focusCard: string | null; reachedBy: string; room: components["schemas"]["RoomView"]; next: { action: components["schemas"]["Action"]; game: components["schemas"]["GameView"] } }\n'
               'export const midgameScenarios: MidgameScenario[] = ' + json.dumps(cases, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + ';\n')
    report = json.dumps(coverage, sort_keys=True, indent=2) + '\n'
    if args.check:
        assert TARGET.exists() and TARGET.read_text() == content, "Mid-game scenario drift: regenerate export_midgame_scenarios.py"
        assert REPORT.exists() and REPORT.read_text() == report, "Mid-game coverage drift"
    else:
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        REPORT.parent.mkdir(parents=True, exist_ok=True)
        TARGET.write_text(content)
        REPORT.write_text(report)
    print(f"{'Checked' if args.check else 'Exported'} {len(cases)} legal mid-game scenarios across {len(ENGINES)} games and both seat limits.")


if __name__ == "__main__":
    main()
