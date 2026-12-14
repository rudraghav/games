# Dance together

Open [party-dance.html](party-dance.html) in a current browser. The file
contains the app’s party floor, avatar movement, table directory and dance
controls. Three simulated guests respond locally. You can try it without
an account, network or microphone. Reloading resets the demo.

1. Choose **Dance**. Mira sways, Dev bounces and Tara waits. Select
   **Spin**. On the next update, Tara starts spinning with you.
2. Choose **Join** beside Mira. You walk over and match her step.
   Choose **Dance** to change steps or stop. The list view has the
   same choices. Reduced motion keeps the dancers identifiable.
3. In the dance panel, choose **Turn on sounds & beat** or **Hear beat**.
   Try **Stop dancing** and walk away from the group. The drums fade.
   Choose **Gather everyone** to bring the guests closer. **Mute beat**
   quiets the drums. The **Party sounds** switch also silences game cues.
4. Use **Guide** to move the group to another space. Listen for a different
   rhythm in each one. Select **Tables** to watch a simulated match, try the
   picture puzzle or open another table. **Go to party** keeps your seat.

## Rebuild and verify

From the repository root with workspace dependencies installed, run

```sh
node docs/evidence/destinations/dance-preview/render.cjs
```

Use `--stdout` to stream the HTML without writing it to disk. The
[table walkthrough](../tables-preview/README.md) supplies the shared shell,
offline assets and game simulations. Sound preferences stay in memory.
The file excludes account, voice and network code.

Checks run before rendering. They cover the simulated guests in all five
destinations with both motion preferences, step matching, stopping,
expiry, clock wraparound, near and distant sound levels, the sound switch
and 50 map projections at five widths. The table scenarios run alongside
these checks. Browser layout, physical playback and real network timing
need separate verification.
