# Sign in

`/sign-in?next=<page>` is the header's Sign in. One card: Continue with Google
(`shared/GoogleSignIn.tsx`) and "Keep playing as a guest" back to `next`. It reads
an existing session with `passiveApi` and never creates a guest. Signed in, it
offers Continue and Your profile. `next` passes `safeReturnPath` on the server
page, so only plain same-site paths are used. The flow, the conflict choice and the
redirect fallback are described in `features/profile/README.md` and
`docs/GOOGLE_SIGN_IN.md`.
