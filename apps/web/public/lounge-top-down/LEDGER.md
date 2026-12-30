# Top-down room art

Every picture here was painted for this project on 30 December 2026 with the GPT image tool in the
Codex app, from written descriptions. No stock art, no other game's art and no brand is in them.

| File | Source | Licence |
| --- | --- | --- |
| `beach.webp`, `fair.webp`, `lodge.webp` | One sheet per room. Painted sheets of 12 objects each, and three larger paintings (carousel, stage, hot spring), cut out of a flat magenta background and packed. The places are listed in `world/top-down/art/<room>.ts`. An object two rooms use is on both sheets. | Project owned |
| `sand.webp`, `grass.webp`, `deck.webp`, `stone.webp`, `cobble.webp`, `snow.webp`, `ice.webp` | One painted ground each, made to repeat. | Project owned |
| `beach-map.webp`, `fair-map.webp`, `lodge-map.webp` | A small picture of the finished room, drawn from the room itself by `node scripts/draw_lounge_maps.mjs`. Run it again after a change to a room. | Project owned |

What every description asked for: the camera exactly straight down, soft hand-painted colour, sun
from the upper left, no cast shadow, no outline, no text and no people. Two of our own room
pictures were attached to show the painting style. The room draws its own shadows, water, walls,
night and light, so a new object needs only its top.
