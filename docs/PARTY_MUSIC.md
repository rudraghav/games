# One DJ for the whole party

Private parties · Local implementation · 29 December 2026

Everyone at a party hears the same record at the same moment. Any guest can change it.

- Music is already chosen when the first guest arrives. Each space opens with its own record.
- A round **now playing** button sits on the map and in the list. It shows the record, and a muted
  sign if you cannot hear it. It opens the crate of seven records.
- A device that has never been asked about sound is offered it once, on arrival. Nothing plays
  before a press: browsers require it, and so does good manners. **Mute for me** affects only you.
- A guest's pick keeps the floor for 20 seconds before another guest can change it. The host can
  always change or stop it. Everyone else sees who put it on.
- The music is heard in the whole space, louder by the decks, and drops to about a third while
  someone near you talks. It carries on, quieter, while you play a table game inside the party.
- In the Frat House and Dune Palace the decks, the loft turntable and both stages play this same
  record. In public lounges they still play each visitor's own choice.
- Dancing moves in time with it: every record runs at 120 BPM, the tempo of the
  [shared dance clock](PARTY_DANCE.md).

## How it stays together

`games.rooms` holds `party_record`, `party_record_at` and `party_record_by` (migration
`5b1d8e40c7f3`). `PUT /v1/rooms/{id}/party/record` takes `{zone, record}`, where `record` is one of
the seven ids or null for silence. The party pulse returns `deck`: the record, a pick id, who chose
it while they are present, and `elapsed_ms`. A pick starts on a bar of the shared beat. No sound,
address or file name comes from a guest.

The browser maps `elapsed_ms` to the midpoint of its own request, as the dance clock does.
`party-speaker.ts` starts the loop at that position, allows for the device's output delay, and moves
the needle if it slips by more than 60 ms. It is handed to `PartyFloor` as a prop, so the floor and
its offline rehearsals never fetch anything.

Measured between two separate Chrome processes on one Mac, from the sound that reaches the output:
1 to 10 ms apart, 29 ms after a reload. Bluetooth speakers and real phones were not measured.

## The records

`scripts/make_party_records.py` synthesises the five long records from arithmetic alone: no samples,
recordings or licences. Each is 32 bars (64 seconds) and about 890 KB, loaded only when you listen.
They are mixed on a circle, so the end runs into the beginning. Each file carries half a second of its
own loop at both ends, which hides the padding an MP3 decoder adds. Courtyard and Afterglow are the
two older venue loops, stretched by under two per cent onto the same beat.

To add one: write a function in that script, add its id to `PartyRecord`
(`backend/app/rooms/party_types.py`), and give it a name in `model/party-music.ts`. Its loop must be a
whole number of bars and divide 192 seconds.

## Before rollout

Apply `5b1d8e40c7f3` before the new server starts. It only adds three empty columns. An older browser
ignores `deck`, and a newer browser hides the music button when the server sends none.
