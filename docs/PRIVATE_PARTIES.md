# The first ten minutes of a house party

**28 December 2026 · Hosting and entry**

A group can meet before deciding what to play. Members keep their place
through a walk, a game, a rematch or a change of venue. The private floor
and its game tables share one guest list.

## Loading and verification

A room snapshot identifies the space and the door state. Live party requests
load the detailed guest, table and voice validators on demand. Opening a game
or watching a public screen does not load those validators. The spectator
client keeps the same session checks and public projection as the lounge.
Run the frontend verification group with the standard production build to
check the existing first-load and lounge asset budgets.

## What to try

1. Choose **Host a party** at home or **Spaces → Host a house party** from
   a public venue. A linked account with lounge access can host. Pick one
   of the seven spaces, name the party, set **Who can join** and choose a
   **People limit** from 2 to 30. Leave **First game** at **Just hang out**
   or choose a game. An unlisted friends lobby can also host a party.
2. Open **Party controls**. Share the invitation or QR code, or have a
   friend use **Join by code** or **Join** at home. In username mode, invite their
   account directly. In approval mode, a visitor chooses **Ask to join**
   and you choose **Admit** or **Decline**. An admitted guest selects
   **Check approval** to enter. Each request expires after ten minutes.
   An approval is valid once for ten minutes and reserves no space.
   Guests need lounge access. The map address only works for members.
3. Walk apart, wave, then **Gather everyone**. Your friend can select
   **Walk to host** or dismiss it. In the garden, tap the pond to feed the koi.
   The list view offers the same social actions without a graphics requirement.
   Try [Dance](PARTY_DANCE.md) to match a friend and hear the beat nearby.
   Open [Circle](PARTY_CIRCLES.md) to invite a friend into a conversation
   while you walk. A change of group clears old notes and disconnects voice.
4. Open [Tables](PARTY_TABLES.md). The host can start the first game on
   Table 1. Members can open the three side tables even if Table 1 is empty.
   Try **Party controls → Play inside the party**, then **Go to game**.
   Your avatar stays put and any existing voice session stays connected.
   Hold the mic to speak to nearby guests or your circle. **Back to floor**
   returns you to the party. A separate game page offers **Go to party**.
   Your seat survives either route and game clocks keep running.
5. Move the group to Dune Palace to visit the stages and tea cart, then
   try a local game at Frat House. Try both stairs, the record players, dance tiles and the backyard. Recipients see the drink base or sweet carried by the host. Exact recipes and record choices stay on each device. Moving keeps the games, invitations and
   members. Guests need access to each destination to follow the group.
   A lock prevents new arrivals while allowing members back in.

## Walking in, and staying in the swing of it

**29 December 2026.** People find each other by walking. None of this ranks anyone.

- **Arrivals.** Everyone comes in by the door. A newcomer sees one line, **Tap someone to
  wave**. The host sees **Asha just arrived · Welcome them**, which walks them over and
  waves. A wave aimed at you offers **Wave back**, then **Walk over**.
- **Walk your answer.** The host starts it, or anyone once **Guest settings → Guests can
  start Walk your answer** is ticked. The floor splits in two, with an answer on each half.
  Walk to your side, tap it, or press 1 or 2. Twelve seconds, then six to see who stood
  where, six times. The host, or whoever started it, can skip or stop. Afterwards
  people are paired by how often they agreed, and only the two of you hear about it. With
  an odd number, the one left over hears about their own closest match. There are 48
  questions, and none repeats until all have been asked.
- **The host's nudge.** When three or more people have stood apart for 45 seconds, the host
  alone gets one idea: **Start Walk your answer**, or a game at the table two friends are
  beside. It comes at most every ten minutes, whether you take it or choose **Not now**.
- **The night, remembered.** When the party ends, everyone still there gets one card: the
  place, the date, how many came, the people in the room, the games you won and who you
  agreed with most. A guest who leaves after 15 minutes gets one too. **Save picture** makes
  the PNG on the device. Nothing is uploaded. Someone who left, was removed or is blocked
  is not on it. There is no card if you were the only one who came. The photo booth is in the public lounge, so its pictures are not either.

The server holds which question is on and when it ends. An answer counts only while that
question is open, and the count stays hidden until the time is up. People with a block
between them are never paired, and each simply doesn't see the other. Answers are kept with
the membership and go when the party closes. Offers and the nudge live on one device only.

Before release: apply `a4c81f0e6d27` after `7b3e9d15c0a4`, then try a round with a real group
of eight or more on phones. That has not been done.

## What private means

| Control | Result |
| --- | --- |
| Copy space link in the public directory | Opens a public destination. Capacity can split groups. |
| Copy invitation in a private party | Uses the current room invitation. Anyone who obtains it may try to join, subject to the door and normal access checks. |
| Anyone with the link | Any eligible person with the current link or code can join, including someone who receives a forwarded copy. |
| Invited usernames only | The visitor must sign in with the invited account. |
| Ask to join | The visitor needs an account invitation or a current host approval for their identity. |
| People limit | Counts the host, spectators and main-table bots. The host cannot lower it below current membership. Each game has a separate seat count. |
| Change entry rules | Clears pending invitations, requests and approvals. Switching back to link entry also replaces the link and code. |
| Lock door | Pauses new admissions. Members can come back. Unlocking restores current invitations. |
| Replace invite | Rotates the link and room code. Current members stay. |
| Remove or ban | Available in Party controls and the room’s people tools. Removal ends current access. A ban also refuses re-entry while active. |
| End party | Finish active side games first. The party closes along with its side tables. An existing main game remains unlisted. With Table 1 still empty, the whole gathering closes. |

Position sharing uses a server check on each update. The display drops inactive
guests after ten seconds. The next update in that room clears expired rows.
An idle room can retain the last position until another update or cleanup.
Only the latest pose is stored. Reactions are short, fixed cues. Game hands,
game chat, room invitation secrets and Tarot never enter the position
response. The circle field carries only the viewer’s own invitation or
current group and its recent notes.

In this checkout the floor schedules fresh requests from dispatch, with at most
one in flight. Target intervals are 2 seconds at rest, 1.2 seconds while
walking and 1.08 seconds during voice, a circle or a dance. A visible first
step, a stop, a reaction and a changed drink can bring the next update
forward within the same budget. The server still stores the latest private
pose. A backend round trip remains part of remote delivery.

Hosts waiting for requests and seated players waiting on a main-game turn
use the private room change signal to refresh the guest list or turn
indicator. When the main table is open it owns that subscription. Other
guests follow the revision sent with the next floor update. Each read
rechecks membership.

An accepted change can send a private, empty `party_changed` notification
to eligible guests. Movement reaches all eligible peers through six visitors. Above
six, the server targets a nearby and rotating subset while polling continues.
See the [recipient budget](../backend/app/rooms/README.md) and
[change-hint tests](../backend/tests/test_party_change_hints.py). Each notification can only ask
for a fresh authorized response. No game or voice decision uses notification
contents. Two disposable guests verified hosted notification delivery,
block, removal and denied reconnect ahead of the app release. See the
[measurement notes](evidence/lounge-motion/README.md).

The optional
[private voice pilot](PARTY_VOICE.md) is off by default. Guests join as
listeners and can separately enable push to talk. No recording is provided.

## Release order

| Order | Decision to make | How to decide |
| --- | --- | --- |
| 1. Test the whole evening | Can the host gather friends and keep them together across rounds? | Run six groups of three to six on a mix of real phones and laptops. Try a late join, a lock and a reconnect. Time the first shared action and record whether they need a second link. |
| 2. Improve motion before adding more furniture | Do guests see movement quickly enough to follow each other? | Measure visual delay with two clients plus database load at 2, 8 and 20 guests. If people overshoot or appear to jump, move live motion to an authorized private channel. Preserve server checks for membership, expiry and removal. |
| 3. Verify opt-in voice on physical devices | Can two conversations share the same room? | First run a consent-based push-to-talk pilot with linked, age-confirmed users. Test two conversations, mute, block, headphones, denial, backgrounding, removal and reconnect on Safari and Chrome. No microphone before opt-in. |
| 4. Make a return visit feel personal | Do groups return even without a planned game? | Offer a shared queue of licensed tracks, a host-selected decoration and a group photo by consent. Compare return visits with groups that had the original room. |
| 5. Serve larger groups | Is one game leaving people out? | Test the four-table pilot. Observe how long the first spectator waits and whether the group can regroup without another invitation. |

**Proposed pilot targets, not measured results.** Five of the first six
groups should get two people interacting within a minute of the second arrival.
At least five should start a game and regroup without another invitation.
No removed guest may read party positions. A privacy failure stops expansion.
Measure manually in the pilot without storing invitations, voice, names or
coordinate histories. This small pilot tests usability, not retention lift.

## Design references

- [Gather Classic's movement controls](https://support.gather.town/articles/1285650718-looking-moving-around-the-office)
  turn a wave into an optional walk. The party's host call follows that pattern.
- [Discord's pause control](https://support.discord.com/hc/en-us/articles/8458903738647-Pause-Invites-FAQ)
  preserves valid links during temporary closures. This informed the separate
  door and invitation actions.
- [Discord Activities](https://support.discord.com/hc/en-us/articles/21334461140375-Using-Apps-on-Discord)
  let people in the same call join an activity. Here the table and map share
  one room while people choose where to spend time.
- [LiveKit's token documentation](https://docs.livekit.io/frontends/reference/tokens-grants/)
  describes revocation differences across deployments. The voice pilot must
  test removal with a previously issued token and a refreshed one. Distance
  volume alone cannot enforce who subscribes to audio.

## Engineering checklist

For public discovery on a fresh visit, build the web app with `LOUNGE_ACCESS=everyone`
only when the API admits everyone. A restricted build leaves discovery to the
authenticated directory. The API enforces access in both cases.

Apply Alembic revision `b6f841cd209e` after `a92f6d3b7ce1` before serving
the new API. Verify the upgrade on disposable PostgreSQL. Check concurrent
joins at the limit, a locked door, expired approvals and rejection of old
codes after a switch to link entry. End active parties before a downgrade.
Run `tests/browser/private-party.spec.ts` and `tests/browser/party-social.spec.ts`
against an isolated development instance. Confirm invitation flows on a real
phone and verify that opening the game without voice never requests the mic.
