# Conversation circles

Open [party-circles.html](party-circles.html) in a current browser. The map,
guest list and conversation panel are the same ones the app uses. The other
people and matches are simulated. The rehearsal works offline without an
account, microphone or connection to the voice service. Messages stay in
memory on this page and replies are scripted.

## Try a small conversation

1. Open **Circle invite** and choose **Accept invitation** within 30 seconds.
   **Guide** → **Start over** brings back Mira’s invitation if it expires.
2. Send Mira a short message. Wait for her reply. Close the panel and
   reopen it to see the same conversation.
3. Choose **Leave circle**. Open **Circle** again and choose **Invite**
   beside Dev. He joins after a few seconds. Send another message.
4. Choose **Invite another guest** and invite Tara. When Tara joins, the
   message you sent to Dev disappears. Send a new message to the group.
5. Choose **End circle**. Try **Dance** or **Tables**, or move the party
   to another lounge from **Guide**.

In the rehearsal each new visit to a space, including a return from a
table, begins with a fresh invitation. Notes expire after a minute. Only
the latest eight are shown. Ten seconds without a floor update clears
the simulated conversation.

## Rebuild

From the project root, run

```sh
node docs/evidence/destinations/circles-preview/render.cjs
```

Add `--stdout` to stream HTML without writing a file. This reuses the
[table shell](../tables-preview/README.md) and [dance cast](../dance-preview/README.md).
It embeds local assets, fonts and licenses. It fails if network, browser
storage or microphone APIs enter the bundle.

The generator checks all five spaces with both motion settings. Circle
scenarios cover consent, expiry, cancellation, interrupted commands, a
stale recipient list, host controls, delayed replies, conversation limits,
and whether dancing and table seats survive. The checks also exercise the actual
client controller against the simulator, including a late presence response. Access control, provider isolation, real browser layout and
multi-device behavior require their own tests.
