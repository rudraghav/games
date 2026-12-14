# Four players on one device

Open [house-party.html](house-party.html) in a current desktop browser.
On a wide screen, Mira and Ravi appear side by side. Choose a name to
change the right-hand guest. **One view** lets you change the first player.
On a small screen the name buttons switch between players. Use **Guide**
to move the group. Reload to start again.

Each guest runs the app's own PartyFloor with a separate viewport, sound
choice, composer, dance controls and voice session. The page holds a
common guest list, four possible game tables, cooperative matching puzzles
and temporary conversation groups. You can see any player's screen by
choosing their name. Keep real private messages out of this walkthrough.

The voice controls play synthetic tones through the local device. Use
two guests to try distance and mute, or walk apart while in circle voice.
The walkthrough has no network, microphone, account or durable progress.
See the [app preview and checks](../../../PARTY_INTEGRATION.md) for real
game rules and server authorization.

From the project root, run `node docs/evidence/destinations/shared-preview/render.cjs`.
The generator runs the seat, audience, puzzle and five-space checks before
packing local assets and licenses. Add `--stdout` to stream the HTML instead.
