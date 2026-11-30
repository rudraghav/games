# Profile and account connection

ProfileScreen owns editable name/avatar and match history. AccountSection owns
Google connection and verified-email linking. AccountNav (the header's Sign in)
opens `/sign-in?next=<page>` (`features/sign-in`) without creating a guest; once
signed in it opens the profile.

Both pages use `shared/GoogleSignIn.tsx`. On the origin Google lists for the Games
client (`NEXT_PUBLIC_GOOGLE_ORIGIN`, with `NEXT_PUBLIC_GOOGLE_CLIENT_ID`) it draws
Google's own button (`lib/google-identity.ts`), so Google names the Games site; the
ID token and its nonce go to Supabase. Anywhere else (local, previews), or if
Google's script does not load, it uses the redirect flow through Supabase.

`lib/account-auth.ts` signs in an empty visitor, links Google to a guest with saved
play (same player id, games kept) and to an email player. A Google account that
already has a player is a choice, not an error: "Switch to my player" signs in to it
(the guest's games stay with the guest) or "Keep playing as a guest". Guest data is
never merged into another account. Only openid/email/profile are requested. No
Google secret belongs in this app.

The redirect flow saves the page to return to in a short-lived first-party cookie
(`games-return`, 15 minutes). `/auth/callback` exchanges the PKCE code, reads and
clears that cookie, checks it again with `safeReturnPath` (plain same-site paths
only) and returns there; a failure goes to `/sign-in` with the reason, and no saved
page means `/profile`. It never takes a return address from the URL or shows
provider error text. Callbacks are private and not cached. Cancel or failure does
not sign the current player out. See `docs/GOOGLE_SIGN_IN.md`.

Completed Tarot history links to `/readings/{matchId}` so a later spread or closed
room cannot replace the saved reading. Roulette and Slots open the owner’s saved
spin receipts at `/games/{gameId}/results/{matchId}`, including after a rematch
or room closure. Other game history retains its room link.
The archive authorizes the saved participant on every request; switching to a
different existing account does not make the earlier guest's readings public.

## Username

"Let friends find you" in Player details holds the shared `UsernameField`
(`shared/UsernameField.tsx`): 3 to 20 letters, numbers or underscores, lowercase
as typed, with the @ shown beside the field and never sent. Save calls
`api.setUsername`, Remove calls `api.clearUsername`, and both update the cached
player. The server's message is shown for a taken, reserved or invalid name. The
field is disabled until a profile exists ("Save your name first, then choose a
username."); guests can choose one too. The same field opens from the lobby's
invite panel.

The intro links to `/rewards` ("Progress and rewards"), and the avatar colour
choices are drawn wearing the player's current frame (`profile.frame`).
