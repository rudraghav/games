# The first ten minutes of a house party

**Product direction · 12 December 2026 · Local implementation and next experiments**

A good first session starts when a friend meets you somewhere, gives you
something to do together, and stays with you after the game. The initial
product decision is to make the friends room the party's home. Its membership
survives a walk, a table visit, a rematch and a change of scenery.

## Loading and verification

A room snapshot identifies the space and the door state. Live party requests
load the detailed guest, table and voice validators on demand. Opening a game
or watching a public screen does not load those validators. The spectator
client keeps the same session checks and public projection as the lounge.
Run the frontend verification group with the standard production build to
check the existing first-load and lounge asset budgets.

## What to try

1. In a public space, choose **Spaces** and **Host a house party**. Pick the
   first multiplayer game. Alternatively, open a private friends lobby and
   select a destination there. A linked account with lounge access hosts.
2. Open **Party controls** and copy the invitation for a friend. The browser's
   party URL alone cannot admit them. In the game lobby the existing room
   code, invitations and people tools still work. Guests need lounge access.
3. Walk apart, wave, then **Gather everyone**. Your friend can select
   **Walk to host** or dismiss it. Tap the pond to approach and feed the koi.
   The list view offers the same social actions without a graphics requirement.
   Try [Dance](PARTY_DANCE.md) to match a friend and hear the beat nearby.
   Open [Circle](PARTY_CIRCLES.md) to invite a friend into a conversation
   while you walk. A change of group clears old notes and disconnects voice.
4. Lock the door and choose **Go to game**. Ready up and play using the normal
   game rules. **Go to party** takes a member back even while the door is locked.
   During play, game turns and clocks continue. Use [Tables](PARTY_TABLES.md) to play up to four games together. People in the game are still members, even when absent from the map.
5. Move everyone to the observatory or open the terrace for a new game.
   A destination change keeps the game, invitation and members. Guests who
   lack access to a destination can still return to their game.

## What private means

| Control | Result |
| --- | --- |
| Copy space link in the public directory | Opens a public destination. Capacity can split groups. |
| Copy invitation in a private party | Uses the current room invitation. Anyone who obtains it may try to join, subject to the door and normal access checks. |
| Lock door | Pauses new admissions. Members can come back. Unlocking restores current invitations. |
| Replace invite | Rotates the link and room code. Current members stay. |
| Remove or ban | Managed through the room's people tools. Removal ends current access. A ban also refuses re-entry while active. |
| End party | Waits for side games to finish, closes extra tables, clears positions and unlocks admission. The unlisted game room stays. |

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

Apply migration `a92f6d3b7ce1` before deploying the backend. Games production
applied it on 21 December 2026. A server-accepted
change can send a private, empty `party_changed` notification to eligible
guests. With more than six visible visitors only arrivals and interactions
trigger it. Movement then relies on polling. Each notification can only ask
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

Review and apply Alembic revisions `89b6d8abae21`, `c83adf7015bf`, `d4bc157f409e` and `68d72a83c610` on a disposable PostgreSQL
database before a deployment. Test simultaneous joins during locking, direct
client grants and upgrade from `63889283cab3`. End all active parties before
a downgrade. Run the full verification groups, including the standard bundle
budget and `tests/browser/private-party.spec.ts`, then walk the route on an
actual phone. Current evidence is in the checkout's verification notes.
