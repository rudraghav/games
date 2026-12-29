# Private party voice

**Local responsiveness build · 21 December 2026 · Disabled by default**

A group can split into conversations by walking between tables. To try the
interaction without a provider, run the rehearsal from the repository root.

```sh
node docs/evidence/destinations/voice-preview/render.cjs
```

Open the generated [voice-rehearsal.html](evidence/destinations/voice-preview/voice-rehearsal.html)
in a browser and walk over to Mira. Her high chimes fade when you walk away. Dev’s descending
notes take their place. Gather everyone to hear them together. The rehearsal
uses simulated people and tones in all five spaces. No network or microphone
permission is required. Its listening quiz is specific to the rehearsal.

## What a guest experiences

1. Open a private house party. If both the deployment and your account are
   eligible, open **Party voice**, confirm you are 18 or older, then choose
   **Join voice**. You join as a listener. The speaker button controls room
   ambience independently. For directional playback, select **Use stereo
   with headphones** before joining. Leave it off on speakers. The choice
   resets when you leave. Use **Allow audio** if your browser requires it.
2. Look for a speaking ring or **Speaking** in the guest list. Walk over to
   join a conversation. The voice panel lists people in range. **Mute** silences
   one person for you. They can still hear you. A block uses existing lounge
   controls and removes the pair from each other’s roster.
3. **Test microphone** requests audio only. The local meter times out after
   30 seconds. It has no output and publishes nothing. **Enable push to talk**
   prepares a disabled microphone track. Hold the talk control with a finger,
   mouse, Space or Enter. Release to go quiet. The button pauses after 20
   seconds and becomes unavailable when nobody is in earshot. Other eligible
   guests may walk into earshot while you speak.
4. **Turn off mic** stops capture while you keep listening. **Leave voice**
   stops both. A hidden tab, changing spaces, going back to a game and
   losing the session also require a new opt-in. Losing window focus releases
   a held microphone. No recording, transcription or automatic rejoin.

## Camera

Camera is part of voice, never a separate audience. It needs `PARTY_CAMERA_ENABLED=true` as well
as working voice, and stays off by default.

- **Check my camera** opens the device and shows you only to yourself. **Turn on camera** then
  shows you to the people who can hear you: nearby on the floor, or everyone in your circle.
- Your face replaces your picture in your round place on the floor and in the guest list. Your own
  view is mirrored. A red **Camera on** button stays in the header; one press turns it off.
- Leaving voice, hiding the tab, changing your circle, losing the connection or unplugging the
  camera turns it off and stops the device. It never comes back by itself.
- **Hide** beside a name removes one person's camera for you. They stay in earshot and are not told.
  Mute and Hide are separate. A block removes both.
- You receive at most the eight nearest cameras. Each is about 320 px, 15 frames a second and
  capped at 150 kbit/s, so one viewer of eight faces uses about 0.5 GB an hour. Check the
  provider's transfer allowance before enabling it for many people.
- Nothing is recorded or stored. The provider room carries the video; Games servers never see it.
- `adaptiveStream` is off on purpose. The SDK pauses video that is not in a visible video element,
  and the floor draws faces in WebGL. We subscribe to the faces we want instead.

## Last Local teams

Friends who share a [Last Local run](TEAM_RUNS.md) use the same relay for game messages. Each run has its
own channel, and its pass carries data only: no sound, no picture, no voice roster. It has its own switch,
`PARTY_COOP_ENABLED`.

## Permission boundary

- Lobby membership alone grants no media access. The room service checks an
  active human member, a current position, access to this private destination,
  room and zone moderation, the host’s block relationship and game restrictions.
  It requires an explicit adult confirmation and a non-anonymous Google-linked
  identity from signed account metadata. Adult confirmation is self-attestation.
  The development-only linked profile simulates a linked account. Hosted changes
  to a provider identity may take until the signed session refreshes.
- Joining issues a new random participant ID and a 60-second admission JWT.
  A keyed digest of the room and space identifies the provider room. Publishing
  is limited to microphone tracks, plus camera tracks when camera is enabled. The app stores no token in a URL, query
  cache or database. LiveKit receives the media and connection metadata.
  The Games server keeps the latest pose, session ID and last renewal only.
  The in-memory grant is passed to the SDK after an authorized pulse.
- The party service returns nearby identity pairs only to the current voice
  tab. It checks both parties’ visibility, consent, a six-second renewal window
  distance strictly under seven world units, and no wall between them in the
  same room ([Rooms at a party](PARTY_ROOMS.md)). No roster means disconnect.
  An empty roster means keep listening. A silent tab cannot move the active
  speaker. Another voice join replaces that speaker’s earlier connection.
- Each official client starts with automatic subscription disabled and denies
  all subscribers to its microphone during publication. It sends the relay an
  exact allowlist on change and subscribes only to eligible microphone tracks.
  Listener movement and camera changes refresh the local mix. A 140 ms
  health check also runs when standing still. Only another authorized pulse
  can add them. Per-guest audio volume is 1 − (distance / 7)². Browsers that
  ignore element volume still lose subscriptions at the boundary.
- With headphones selected, supported browsers use a mono source, gain
  and stereo panner per allowed track. Pan follows the screen direction.
  A 25 ms time constant eases movement. Mute, loss of access and leaving
  disconnect immediately. Speakers and circles use ordinary media playback.
  The same fallback applies when stereo processing is unavailable.
- Movement is sampled. A remote change takes a pulse and network transit to
  reach peers. The browser closes voice on an unsuccessful pulse or 4.5 seconds
  without a fresh roster. A successful position request does not reinstate
  expired consent. Removal, bans, blocks, changing hosts or destinations and
  departure can evict the affected provider identities after database commit.
  The server logs a failure count on a failed removal. There is no durable
  retry queue. Stale rows are swept by further activity in that room.
- Token expiry limits admission. It does not end a connected session. Cloud
  removal and publication permissions are separate controls. The publisher
  sends the allowlist to the relay. Proximity is based on guest-reported
  movement and is unsuitable as confidential breakout-room isolation.
  Other people in the provider room may still observe participant or speaker
  metadata. Run the removal tests below before expanding access.

An open [conversation circle](PARTY_CIRCLES.md) uses the floor's own voice, heard by distance.
Closed circles use separate provider rooms.
When a guest chooses circle voice, the grant must match the current
circle ID and the server checks the full group. Distance applies only to
ordinary floor voice. Changing the group clears the grants and requests
removal from the old room. Test that floor bystanders, former members and
other circles never hear a new group. Joining a circle never opens a mic.

## Pilot setup

1. Review the five [party migrations](PARTY_CIRCLES.md#integration-checks)
   through `7c93f0b21e46`. On a disposable
   Games PostgreSQL instance test upgrade, downgrade, direct client denial and
   role isolation. All five migrations are required by the new app even with voice
   switched off. On rollback, disable voice and drain live sessions first.
   Downgrades reject remaining circles or fresh voice rows.
2. In a network-enabled build workspace install the optional browser asset
   from the repository root. Build in the same workspace. The installer checks
   the npm registry signature and archive digest for livekit-client 2.26.3.
   It writes the UMD and license to an ignored, versioned directory and prints
   the public SHA-384 hash. Guests request only that same-origin asset after
   consent. Do not place a provider secret in a frontend variable.

   ```sh
   NEXT_PUBLIC_PARTY_VOICE_INTEGRITY="$(node scripts/install_party_voice.mjs)" &&
     export NEXT_PUBLIC_PARTY_VOICE_INTEGRITY &&
     pnpm build
   ```

3. Use a dedicated LiveKit Cloud project. Configure the backend’s
   `LIVEKIT_URL` as a bare `wss://<project>.livekit.cloud` origin, the
   `LIVEKIT_API_KEY` and the `LIVEKIT_API_SECRET` (32 or more characters).
   Use HTTPS for the web app. Keep the lounge restricted to the pilot
   accounts. Set `PARTY_VOICE_ENABLED=true` only in that environment.
   Add `PARTY_CAMERA_ENABLED=true` when camera has passed the same device checks.
4. Verify microphone permission, denial and re-entry on two physical phones
   and a laptop. Run two simultaneous conversations with four people. Have
   a listener walk in and out, mute, block and get removed while speaking.
   Check the guest list, sound, speaking indicators and microphone light
   through navigation, network loss and backgrounding. Confirm a removed
   participant cannot rejoin with an earlier or refreshed token. Check echo
   and speakerphone volume on Safari and Chrome. Measure latency and battery
   over twenty minutes. Stop the pilot on unauthorized playback or capture.
   Keep invitations, tokens, recordings and identifying screenshots out of
   evidence.

## Repeatable local checks

```sh
node --test scripts/install_party_voice.test.mjs
backend/.venv/bin/python -m pytest backend/tests/test_party_voice.py backend/tests/test_private_party.py backend/tests/test_auth.py -q
pnpm exec vitest run party-voice party-mic livekit-loader
python3 -B scripts/verify.py browser --browser-file tests/browser/party-voice.spec.ts
```

The browser spec serves the generated rehearsal from memory with device
permissions disabled. It cannot establish physical echo cancellation, relay
permissions or cross-device quality. The server tests mock the provider.

## Implementation references

- [LiveKit access grants and token lifecycle](https://docs.livekit.io/frontends/reference/tokens-grants/)
- [Cloud participant removal and revocation timestamps](https://docs.livekit.io/reference/other/roomservice-api/#removeparticipant)
- [Publisher subscription permissions](https://docs.livekit.io/reference/client-sdk-js/classes/LocalParticipant.html#settracksubscriptionpermissions)
- [npm registry signatures](https://docs.npmjs.com/about-registry-signatures/)
