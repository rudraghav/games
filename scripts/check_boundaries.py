"""Focused import guards: no game/feature reaches across another module."""

import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
web = root / "apps/web/src"
errors = []


def sources(folder: Path) -> list[Path]:
    return sorted(path for path in folder.rglob("*") if path.suffix in {".ts", ".tsx"})


def imports(path: Path) -> list[str]:
    """The target of every static, side-effect and dynamic import and every re-export."""
    return re.findall(r"\b(?:from|import)\s*\(?\s*['\"]([^'\"]+)", path.read_text())


def web_imports(path: Path) -> list[tuple[str, ...]]:
    """Imports of the web app's own files, as path parts below apps/web/src."""
    found = []
    for name in imports(path):
        if name.startswith("@/"):
            target = web / name[2:]
        elif name.startswith("."):
            target = (path.parent / name).resolve()
        else:
            continue
        if web in target.parents:
            found.append(target.relative_to(web).parts)
    return found


for path in (root / "backend/app/games").glob("*/*.py"):
    module = path.parent.name
    for imported in re.findall(r"from app\.games\.([a-z_]+)", path.read_text()):
        if imported != module:
            errors.append(f"{path.relative_to(root)} imports another game's implementation")
for path in sources(web / "features"):
    module = path.relative_to(web / "features").parts[0]
    for area, *rest in web_imports(path):
        if area == "features" and rest[:1] != [module]:
            errors.append(f"{path.relative_to(root)} imports another feature")
games = web / "games"
# Files beside the game folders, such as types.ts, belong to every game.
common = {"shared", "arcade-kit"} | {path.stem for path in games.iterdir() if path.is_file()}
for path in sources(games):
    module = path.relative_to(games).parts[0]
    if path.parent == games:
        continue
    # The arcade kit serves the games, so it leans on nothing but itself.
    allowed = {module} if module == "arcade-kit" else {module} | common
    for area, *rest in web_imports(path):
        if area == "games" and rest and rest[0] not in allowed:
            errors.append(f"{path.relative_to(root)} imports another game")
for path in sources(root / "packages/ui/src"):
    if any(name.startswith(("@/", "@games/api-client")) for name in imports(path)):
        errors.append(f"{path.relative_to(root)} depends on application logic")
if errors:
    raise SystemExit("\n".join(errors))
print("Game, feature and shared UI import boundaries pass.")
