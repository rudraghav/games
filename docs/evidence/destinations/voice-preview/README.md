# Offline voice rehearsal

Open [voice-rehearsal.html](voice-rehearsal.html) in a current browser.
The file contains the map, fonts, audio and both simulated guests. No account,
network, recording or device microphone is involved. Use the list if a 3D map
is unavailable. The **Guide** button resets the room or switches spaces.

1. You come in by the door. Walk over to Mira, open **Party voice** with the
   headphones button and join to hear her rising chimes. The separate speaker button controls room ambience.
2. Close the panel. Tap Dev on the map or choose **Walk over** beside his
   name in the list. Listen as the high chimes give way to lower notes.
3. Choose **Gather everyone**. Open **Party voice** again and mute one
   guest. Unmute them to hear the two tunes alternate.
4. Choose **Test simulated mic** and **Enable push to talk**. A synthetic
   waveform drives the actual meter. Hold the talk button to hear your own
   note. Release or switch windows to silence it.
5. **Go to game** leaves voice and opens a one-question listening game.
   Returning to the party starts a fresh visit with voice off.

## Rebuild

From the isolated checkout root with dependencies installed, run
`node docs/evidence/destinations/voice-preview/render.cjs`. The generator
uses the existing offline visitor model and styles, the app’s real party floor,
voice panel, proximity logic and microphone controls. It substitutes local
signals for the server, media provider and microphone. The resulting file
uses browser gzip decompression and a network-denying content policy.

The generator exercises all five spaces with both motion settings, including
joining, distance, mute, gathering, held audio, focus loss and leaving. Its
Node checks use simulated audio nodes. A successful build does not establish
browser playback, microphone support or communication between devices.
