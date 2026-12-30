# Friends, party invitations and alerts

Local implementation · 29 December 2026

A party should be easy to have again. People who meet at one can become friends, a host can ask those
friends over with one tap, and a friend can hear about it with Games closed.

## What people do

- **Become friends.** At a private party, open the guest list and choose **Add friend**. The other
  person sees "Leo wants to be friends" on the floor, on the home page and on their profile. Nothing
  happens until they accept. You can only ask someone who is in your room now, so nobody can be asked
  by a stranger.
- **Ask friends over.** Party controls lists your friends with **Invite** and **Invite all**. Each gets
  the ordinary invitation ticket on their home page. It is what lets them in. The rules of the door
  still apply: when the party is not open to anyone with the link, only the host invites.
- **Hear about it.** **Turn on alerts** is on the profile page, and the home page offers it once you
  have a friend. The browser asks only after that tap. An alert says who invited you and which space.
  It comes only from a friend's invitation, at most once in ten minutes from the same friend.
- **Stop.** Remove a friend on your profile; it ends for both and they are not told. Blocking someone
  also ends it. Turning alerts off stops them on that browser. When someone else signs in there, they
  stop once that person's home or profile page shows the alert switch.

Friends see a name and a picture. They never see where you are, whether you are online, or that you
are hosting. A party stays private until its host invites someone.

## Home page

**House party** leads the library, in **All** and **With friends**, with **Host a party**, **Explore
lounges** and **Join by code**. On a narrow screen the header's **Join** does the last one. The picture
is the real Moonlit garden with test guests (`public/art/house-party.webp`). The page
has one large card, so Pop Tarot becomes the first ordinary tile below it. Without lounge access the card is absent and the page is as before.

## How it works

Migration `6d0e4b7a92c5` adds two private tables. `friendships` has one row for two people, lower id
first, with `accepted_at` empty until the other says yes. `push_devices` holds the address and keys a
browser's push service issued. Both have RLS on, no policy and no grants.

| Address | Does |
| --- | --- |
| `GET /v1/friends` | Friends, requests, whom you asked, the server's public alert key |
| `POST /v1/friends` | Ask someone in your room, or accept someone who asked you |
| `DELETE /v1/friends/{user_id}` | Decline, withdraw or end |
| `PUT /v1/alerts`, `POST /v1/alerts/off` | Turn this browser's alerts on or off (five browsers each) |
| `GET`, `POST /v1/rooms/{id}/party/friends` | Whom you invited; invite up to 20, or cancel |

`backend/app/friends/push.py` sends alerts after the invitation is saved, so a refused invitation
alerts nobody and a slow alert service holds no lock. Each message is encrypted for one browser
(RFC 8291) and signed with this server's key (RFC 8292); a test checks the published example. Only
Google's, Apple's, Mozilla's and Microsoft's alert services are ever called. An address they report as
gone is deleted. Nothing about people or addresses is logged. The person who invites waits at most five
seconds for the alert services; a broken or slow one never fails the invitation.

`public/alerts-worker.js` is installed only when someone turns alerts on. It shows the message and
opens the home page. It does not touch page requests or keep anything.

An iPhone allows alerts only for a site on its Home Screen, so there is a small web manifest and the
switch explains the step. In a new Chrome profile the first setup took 6 to 36 seconds, because Google
registers the browser first. The button says it is still working.

## Turning alerts on for the site

Friends and invitations need only the migration. Alerts stay hidden until both values are set:

- `PUSH_PRIVATE_KEY`: a new key, 43 characters. Make it once and keep it secret. Changing it ends every
  alert until people turn them on again.
- `PUSH_CONTACT`: an https page about the site. Alert services may use it to reach whoever runs it. Use
  the site's address, not an email.

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

The alert services charge nothing.

## Checks

`backend/tests/test_friends.py`, `apps/web/src/tests/friends.test.tsx` and
`tests/browser/friends.spec.ts`. On 29 December 2026 a real alert crossed Google's service between two
separate Chrome processes on this Mac: 2.2 seconds from Mira's tap to Leo's screen. Not checked: a
physical phone, Safari, Firefox and Edge.
