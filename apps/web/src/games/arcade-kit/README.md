# Arcade kit

What the browser-only games share. [How the games fit together](../../../../../docs/FIRST_PERSON_GAMES.md).
A game may import the kit. The kit imports no game, and games never import each other.

Every game:

- `host.ts`: the contract with the page. `StartGame` fills an empty element and returns the function that frees it.
- `play-clock.ts`: the frame loop, and a call when the page is hidden or loses focus.
- `frame-budget.ts`: when to draw less sharply so play stays smooth.
- `sound-output.ts`: one route to the speakers with a limiter. `sound-synthesis.ts` makes the samples; there are no recordings.
- `stream.ts`: repeatable numbers for artwork and sound. Rules keep their own seed.
- `free-scene.ts`: frees a three.js scene and its renderer.
- `scenery-kit.ts`, `scenery-surfaces.ts`, `actors-rig.ts`, `actor-gait.ts`: original models and how bodies move.

First-person games, from the whole down to the parts:

- `first-person-game.ts`: the frame. It builds the view, readouts, touch controls and screens, runs the clock and the pause, and stops everything on leaving. A game gives it a name, a theme class and what to do on each frame and each button.
- `first-person-input.ts`: mouse, keyboard and two thumbs turned into one set of controls per frame.
- `heads-up.ts`: the readouts. A game describes what to show as a `Readout`; only changed parts are written.
- `angles.ts`: compass arrows and aim help.

The look is in `packages/ui/src/styles/first-person.css`. A game's own stylesheet changes its tokens.
Rules, scoring, pictures and sounds stay with each game.
