# One party, four tables

Open [party-tables.html](party-tables.html) in a modern browser. This standalone
demo uses the app’s map, movement, table directory and controls. The people and
matches are simulated. It requires no account, network or microphone. Reloading
starts a fresh party.

1. Choose **Tables** or tap a labeled rug. **Walk over** moves you to a
   cushion without joining. The list works without 3D graphics.
2. At Table 2, choose **Visit table** to watch Housie. Look at **Across the
   room** for the other match. Choose **Go to party**, then visit Table 3
   to watch Four in a Row. Both run on their own clocks while you explore.
3. Open Table 4, choose a game and its seats, then choose **Open table**.
   The demo substitutes a small lobby warm-up for the selected game. Match
   all three pairs of pictures. Leave a pair unfinished to try a return visit.
4. Go back to Table 1 and choose **Join table**. Your seat count moves with
   you. Return to Table 4 to resume your puzzle. Each lobby remembers its
   own progress. **Close table** frees the extra rug.
5. Use **Guide** to move everyone to a different space or start over.

## Rebuild

Run from the project root with workspace dependencies installed.

```sh
node docs/evidence/destinations/tables-preview/render.cjs
```

The generator reuses the earlier party preview’s visitors and CSS, embeds the
local art, sound cues, fonts and licenses, and omits the session and media
provider. Use `--stdout` to stream the HTML without writing a file.

Before rendering, ten Node scenarios exercise all five spaces with both motion
preferences, including the four approaches, spectator and seat changes, a
replaced slot, the selectable catalogue and puzzle restoration. Separate checks
validate the Housie calls and gravity and winning line in the exhibition board.
These checks do not verify physical input, browser painting, networked gameplay
or server permissions. The warm-up and spectator loops are demo-only.
