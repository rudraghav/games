# Dance together

Private parties · Local implementation · 12 December 2026

One guest can start dancing while the others keep talking or playing. A
friend can join with a tap. The same moves, people and sound controls are
available on the map and in the list, across all five destinations.

## Try it

Open [party-dance.html](evidence/destinations/dance-preview/party-dance.html)
locally. Choose **Dance** and **Spin**. Watch Tara pick up the step, then
choose **Join** beside Mira. She is swaying, so you walk beside her and
start swaying too. The walkthrough uses simulated guests and games. Tara
copies you only in this rehearsal. In a real party every guest chooses
their own moves. [Rebuild the walkthrough](evidence/destinations/dance-preview/README.md)
from the same UI and local assets.

- **Sway**, **Bounce** and **Spin** keep your position. **Join** moves you
  beside that guest and copies their current step once. It never follows
  them automatically. Your table, seat and game clock stay as they were.
- If a new group starts while you are watching, **Join dance** offers a
  shortcut. An existing conversation or host call takes priority. There
  is no reminder on arrival, reconnect or every change of step.
- **Cheer** sends an ordinary nearby reaction without ending the dance.
  **Stop dancing** stops your own movement. Close the panel to keep moving
  while you explore. Reduced motion shows steady accents and step names.
- At a real party the [shared record](PARTY_MUSIC.md) is the beat, and the panel offers only
  **Turn on sound** or **Mute for me**. The percussion below plays when no record is on, and in this
  rehearsal.
- The beat starts silent. **Turn on sounds & beat** enables game sounds
  and starts percussion. If sounds are already enabled, choose **Hear beat**.
  **Mute beat** leaves other game sounds alone. The broader sound switch
  also stops the beat. Listening never captures a microphone.

## What each person hears

| Space | Rhythm |
| --- | --- |
| Persian salon | A low drum with a soft rim tap and a brushed accent |
| Monsoon terrace | Short, syncopated taps between drum beats |
| Moonlit garden | More space between hits and a quiet shaker |
| Coral club | A lower rim tone and answering offbeats |
| Starlight observatory | A high, bright rim tap over a steady pulse |

Each listener's device synthesizes a single percussion mix. The nearest
dancer sets the level. Stereo placement combines the nearby dancers'
positions and the view angle. A listener who is dancing stays close to
the source. Stop dancing and walk seven map units from the last dancer to
hear silence. Thirty guests never create thirty copies of the beat.

## Presence and timing

The existing authorized private party pulse takes an optional `dance`.
Only `sway`, `bounce`, `spin` and null are accepted. Omission or null clears
a step. A step coexists with a wave, a held item and separately authorized
voice. The result includes the current step on each visible guest and
`beat_ms`, the server's time within an eight-second phrase from 0 to 7999.
A missing phase keeps the feature off for an older server. The public
lounge, party invitations, game snapshots and broadcasts carry no new data.

The client maps a response to the midpoint of the request on the local
monotonic clock. It smooths small phase shifts across the wrap and rejects
slower outliers. One loop spans sixteen beats at 120 BPM. Local movement
starts immediately. Remote steps appear on the next presence exchange.
Devices with asymmetric network delays or buffered speakers can still
differ. This is a shared tempo, with no sample-level synchronization promise.

A hidden tab, failed connection, changed space or unmounted floor drops the
local choice, cancels scheduled notes and releases the audio connections.
A stale response cannot restart playback. Existing ten-second visibility,
membership and blocking rules govern other guests. The nullable field
occupies the existing latest-position row. An idle room may retain that
row until cleanup, without an activity history.

## Before rollout

1. Review revision `68d72a83c610` after `d4bc157f409e`. Upgrade and downgrade
   a disposable PostgreSQL database. Verify the check constraint, existing
   rows and direct client grants before a release.
2. Run the standard checks, including bundle budgets. Exercise the offline
   walkthrough with `tests/browser/party-dance.spec.ts` and two signed-in
   sessions with `tests/browser/private-party.spec.ts`. Check late joins,
   game return, a revoked member, focus return and reduced motion.
3. Listen with separate devices and headphones. Compare the map against
   the list, walk out of range, mute while a hit is scheduled, switch
   spaces and background a tab. Verify voice still requires its own opt-in.
