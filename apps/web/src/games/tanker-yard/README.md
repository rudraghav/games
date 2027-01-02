# Tanker Yard

A first-person defence of one room in a highway dhaba. [Rules and controls](../../../../../docs/FIRST_PERSON_GAMES.md#tanker-yard).
One player, no account and no server. The best number of waves is kept on the device.

- Rules, with no drawing or sound: `rules.ts` is the way in, over `state`, `room`, `paths`, `waves`, `zombies`, `player`, `gunplay` and `ballistics`. One step is a fixed slice of time and all chance comes from one seed, so a match can be replayed in a test.
- The Soaked: `sculpt*.ts` shape bodies from soft volumes, `cast*.ts` give them bones and poses, `motion.ts` and `crowd.ts` place them each frame.
- The room: `yard.ts` puts together the `yard-*.ts` parts.
- The picture: `picture.ts` owns the renderer and its effects passes, `effects.ts` the sparks, smoke and blood.
- `stage.ts` joins the figures, room, picture and sound. `reactions.ts` turns what happened in the rules into sound and effects. `readout.ts` says it in words. `start.ts` runs the screens and the match.

Everything is made in code. There are no model, texture or sound files.

```sh
pnpm exec vitest run apps/web/src/games/tanker-yard
pnpm exec playwright test tests/browser/first-person-games.spec.ts --workers=1
```

The second command needs the Games web server. Check a real mouse, two thumbs on a phone and a lost WebGL context separately.
