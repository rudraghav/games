"""Generate big-screen fixtures through the real screen projection.

For every game, at its smallest and largest room, the table is played forward a
few legal moves and projected exactly as `GET /v1/rooms/{id}/screen` projects
it (a viewer with no seat, no actions). The web tests render every layout from
these, so a table that cannot draw a watcher's view fails there, not on a TV.
"""

import argparse
import json
import os
import random
import sys
from pathlib import Path
from uuid import NAMESPACE_DNS, uuid5

# Some engines list legal moves from sets; a fixed hash seed keeps the played moves the same.
if os.environ.get("PYTHONHASHSEED") != "0":
    os.execve(sys.executable, [sys.executable, *sys.argv], {**os.environ, "PYTHONHASHSEED": "0"})

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "backend"))
sys.path.insert(0, str(root / "backend/tests"))
from test_playthroughs import choose

from app.games.registry import ENGINES
from app.rooms.schemas import MemberView, ScreenView
from app.rooms.views import screen_table

parser = argparse.ArgumentParser()
parser.add_argument("--check", action="store_true", help="Compare projections without writing")
args = parser.parse_args()
path = root / "apps/web/src/stories/generated/screens.ts"
prefix = 'import type { components } from "@games/api-client/wire";\nexport const screens = '
suffix = ' satisfies { label: string; screen: components["schemas"]["ScreenView"] }[];\n'
names = ["Alexandra with a rather long name", "Dev", "Mira", "Sam", "Noor", "Alex", "Jules", "Kai",
         "Robin", "Ari", "Priya", "Tomás", "Lena", "Omar", "Yuki", "Bea", "Femi", "Ines", "Ravi", "Zoe"]
STEPS = 6
screens = []
for game_id, engine in ENGINES.items():
    for maximum in (False, True):
        n = min(engine.manifest.max_players, 20) if maximum else engine.manifest.min_players
        # Every third seat is a bot, with the room's bot identifier shape.
        players = [f"bot:{uuid5(NAMESPACE_DNS, f'games-screen-{i}').hex}" if i and i % 3 == 0
                   else str(uuid5(NAMESPACE_DNS, f"games-screen-{i}")) for i in range(n)]
        state = engine.setup(players, {s.key: s.default for s in engine.manifest.settings}, seed=23)
        randomizer = random.Random(5)
        for _ in range(STEPS):
            if state["phase"] == "finished":
                break
            turn = engine.project_view(state, players[0]).current_player
            if turn is None or not engine.legal_actions(state, turn):
                turn = next((p for p in players if engine.legal_actions(state, p)), None)
                if turn is None:
                    break
            state = engine.apply_action(state, turn, choose(engine.project_view(state, turn), randomizer))
        view = ScreenView(
            id=str(uuid5(NAMESPACE_DNS, f"games-screen-{game_id}-{maximum}")),
            name="Living room", code="482913", game_id=game_id, owner_id=players[0], capacity=n,
            settings={}, status="playing", revision=1,
            match_id=str(uuid5(NAMESPACE_DNS, f"screen-match-{game_id}")), match_version=STEPS + 1,
            paused=False, missing_players=[],
            members=[MemberView(id=p, name=names[i], avatar=i % 8, ready=True, seated=True,
                                connected=True, last_seen=0, is_bot=p.startswith("bot:"))
                     for i, p in enumerate(players)],
            game=screen_table(game_id, state))
        screens.append({"label": f"{engine.manifest.name} · {'maximum' if maximum else 'minimum'} seats",
                        "screen": view.model_dump(mode="json")})
content = prefix + json.dumps(screens, indent=2, ensure_ascii=False) + suffix
if args.check:
    if not path.exists() or path.read_text() != content:
        raise SystemExit("Big-screen fixtures differ from the screen projection. Run scripts/export_screen_fixtures.py.")
    print("Big-screen fixtures match the screen projection.")
    sys.exit(0)
path.write_text(content)
print(f"Generated {len(screens)} big-screen scenarios from the watcher projection.")
