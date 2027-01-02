# Cinder Cross, Tanker Yard and the repo clean-up: 2 January 2027

The owner asked for an entry to Tanker Yard on the games home, for Cinder Cross to stop being part of Last
Local, for shared code across the repo, and then to "push them and deploy".

## What changed for players

- **Cinder Cross** and **Tanker Yard** each have a tile, a page and search words, next to Last Local. They show
  under All and Solo. `browser-games.ts` is the one list; Bay 06 is in it too.
- Codex built Cinder Cross as a Last Local practice because its task ruled out changes to the shared catalogue.
  It has its own rules, controls and renderer, so it is its own game now. Its town, actors and network play are Codex's work.
- A moderator who cannot remove a person or a photo in a lounge now sees why. Before, nothing was shown.

![The Solo list on a computer and a phone](home.jpg)

## What changed in the code

- Both first-person games share one kit: input, pause, sharpness control, sound output, screens and readouts
  (`games/arcade-kit`), and one stylesheet with a small theme each (`first-person.css`).
- An audit found 119 repeated patterns and a second check agreed on 97. They now use shared parts: words and
  names, seats and score order, scoreboards, buttons and errors, card faces, detail parsers, the lounge session
  store, room access and party readers on the server, one bot policy table, test steps and the script bundler.
- Product code is 1,351 lines shorter, new shared files and their comments included. Left alone with reasons: copies that
  only look alike (different wording, limits or fall-backs).
- `check_boundaries.py` now also refuses imports between web games and from the shared packages into the app.

## Checks before the release

- Web tests, types, lint, production build and size limits; tooling; contracts; 9,648 backend tests; access
  rules; migrations; 582 multiplayer tests; load. All pass.
- Browser: 92 of 92 desktop specs and 90 of 91 phone specs, all in a separate guarded Chrome.
- The phone spec `crowded-deal` did not pass: it pressed Escape milliseconds before the new dialog had the focus. It now
  waits for the focus, and that version has not been run. Neither dialog component changed.
- To cover it, all 750 saved positions of all games were drawn with the live and the new code. The 140 Deal positions
  have identical HTML, and the only style rules removed were overridden or unused. The other 86 differences are class names and
  how text is split.
- Both games: 60 to 61 frames a second in Chrome on this Mac, on desktop and both phone orientations.
- Not checked: a physical phone, Safari, Firefox or Edge, recovery after lost graphics.
