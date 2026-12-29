# Conversation circles

**12 December 2026, extended 29 December 2026 · Private house parties**

Two to eight people can have a side conversation while they walk, play with
the scenery or dance. They keep their table seats and remain visible on the
floor. Someone walking up can still wave, but receives no circle notes. A
party host has no special access to other people's conversations.

## On the floor

A circle is a ring of light on the floor with its members spaced round it, facing
in, and a small count. The ring breathes out from whoever is talking. Everyone in
the space sees it, by its host and members only: never its ID, notes or invitations.

People stand far enough apart that each face and name shows; the ring closes up only where
the floor is narrow. While you stand in one, the camera steps back to take in all of it. It
leaves a zoom you chose alone, and comes back to you when you go.

- **Start one:** stop beside someone, or wave at each other, and one of you is offered
  **Start a circle**. It is offered once per pair.
- **Walk up:** its host can tick **Open to the room**. The ring then has an opening and
  its count says **Join**. Tapping either walks you in. A closed ring only says how many.
- **Voice:** an open circle talks on the floor, so people nearby hear it by distance. A
  closed circle keeps its own relay. Changing one into the other asks for a fresh choice.
- **Leave:** **Grab a drink** waves goodbye for you, leaves, and walks you to the bar or
  chai stall, or to another sociable spot away from the ring. It never asks why.
- **Five is a lot:** after 40 seconds with five or more, the newest member is offered
  **Start a new circle with …**. From seven, one more pair is asked. Each is asked once.
- The person who started the circle can leave too. The longest-standing member hosts next.
- **Someone drops out:** a phone that locks, a guest who sits down to play, goes home or is
  removed leaves the circle after at most ten seconds. The others go on in a circle of the same
  kind, open or private, with an empty conversation. Two people are enough. A block between
  members still ends it for everyone.
- The list view has the same circles and **Join** buttons in words.

## Try it

From the map or the list, choose **Circle**. Invite one guest and wait for
them to accept. A recipient can see the proposed group before joining or
declining. An invitation expires after 30 seconds. The person who started
the circle can cancel the invitation or invite another guest once the
previous invitation is resolved.

Send a short note and close the panel. A new reply marks the button. Open
the circle again to catch up. **Leave circle** takes you out. A circle of one
ends by itself. A change of membership
starts an empty conversation, including for returning guests. Recheck the
names before sending. Multiple circles can run independently at one party.

The [offline walkthrough](evidence/destinations/circles-preview/README.md)
uses scripted guests, all five destinations and the actual party controls.
Choose **Guide** then **Start over** to replay Mira's invitation. The
walkthrough has no voice connection. Real guests require the Games API.

## Audience and retention

- A private floor update returns the viewer's circle, an invitation or an
  empty view. An invitation contains the proposed member IDs, never notes.
  Only the inviter sees their pending target in the circle view. Other guests
  still see the usual public poses within the party.
- Each command requires an eligible, active presence in the current space.
  The service checks membership, lounge access, game restrictions, exclusions
  and blocks between every pair. A guest can be in one circle at a time.
  The host can invite one guest at a time. A solo host cannot send notes.
- Notes are limited to 160 characters. The server returns the latest eight
  from the last minute. A membership change rotates the circle ID and clears
  the thread. A blocked pair or a damaged record ends the circle. A missing member
  suppresses the view until the circle is put right without them. Reading never
  writes: the first remaining member whose update notices takes the party's lock and
  gives the others a new circle ID, so the one who went cannot use the old one.
  A pose expires after ten seconds without an update. Leaving the floor for a game
  therefore takes you out of the conversation even though the seat is preserved.
- The host's presence row holds a bounded JSON object. Every other member's row holds
  only their place in the circle and whether it is open, so it survives its host. Fernet encrypts each
  note body with a key derived from the application secret and circle ID.
  Routing IDs, author and timestamps remain visible to the server. Games
  decrypts for current members, so this is server-side encryption. Key
  rotation makes old notes unreadable. The one-minute limit governs delivery.
  Encrypted entries may remain on an idle row until the next cleanup or
  eviction. Anyone who received a note could keep a copy.
- The client keeps the last view in memory. It discards old responses, clears
  stale views after 5.5 seconds without a fresh response and resets the draft
  when the audience changes. Notes do not go to game state, public Realtime,
  the media provider or a saved client transcript. Keep request bodies out of
  diagnostics, browser traces and analytics.

## Optional voice

Text works with voice disabled. A guest who qualifies for the
[voice pilot](PARTY_VOICE.md) can separately choose **Join circle voice**.
Joining starts with the microphone off. Circle listeners can talk across the
floor, even outside ordinary earshot. The relay room is distinct from the
main floor and from each other circle. A change of audience stops local voice,
invalidates the previous grants in Games and requests removal from the old
relay room after commit. Joining the new audience requires a fresh choice, even when
the change is one person leaving a private circle. An open circle talks on the floor, so
people coming and going there interrupt nobody. Blocking someone always disconnects the
floor voice of the person who blocks, in an open circle too.
Provider removal can fail or lag. Verify revocation with real devices before
enabling the pilot. The app does not record these conversations.

## Integration checks

1. Apply `a4c81f0e6d27` after `7b3e9d15c0a4`. It adds `voice_circle` to the presence
   row, so the server knows which relay a guest was granted. Review and exercise the
   five earlier migrations on a disposable Games PostgreSQL
   database in order, from `89b6d8abae21` through `c83adf7015bf`,
   `d4bc157f409e`, `68d72a83c610` and `7c93f0b21e46`. Check direct client
   denial and the rollback guard. Drain voice, end circles and clear expired
   positions before rolling back. Avoid a mixed fleet of voice issuers.
2. Run the backend, migrations, multiplayer, contracts, frontend and tooling
   verification groups. Run the browser group for
   `tests/browser/party-circles.spec.ts` and `tests/browser/private-party.spec.ts`.
   Check the narrow list and the map, including reduced motion, screen reader
   names, soft keyboard, focus return and sending during a roster change.
3. With three signed-in guests, keep one standing right next to the other
   two. Check exclusion from notes and voice, then invite the third and check
   that the previous notes disappear. Repeat with independent groups, a
   declined invitation, a block, a removed guest and a backgrounded device.
   Confirm nobody can speak again without choosing the new audience.
