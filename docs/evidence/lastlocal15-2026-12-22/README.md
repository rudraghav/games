# Last Local V15 production verification

On 22 December 2026, GitHub main advanced from 1d1d7f8 to [83284a8](https://github.com/rudraghav/games/commit/83284a82c73284e6acc1f99bbb88ff47d1c7e01b). The single production deployment dpl_cPSVw23YszAMmrBVzAoQfaRSPZ4u serves [Last Local](https://games-seven-black.vercel.app/games/last-local) in Mumbai. The production alias and both Vercel source fields matched the remote commit. V13 graphics and V15 bot practice shipped together. V14 progression remains a proposal.

## Checks

- Reused the unchanged build's passing local checks recorded in progress.txt, including 1,809 frontend tests, types, lint, 54 production pages, Lounge budgets, 58 tooling checks and three matching V12 replays. The two-client socket test passed again, including shared pause, seat enforcement, disconnect and a bot-assisted run of 3,100 ticks and 461 kills.
- Verified 7,297 upload paths. The same 6,782 runtime files matched before and after. Provider settings and signed voice assets matched V12. No changes to Lounge code, backend, databases or migrations.
- Home, Last Local and Lounge returned 200. All 123 hosted checks passed, including the expected signed-out 401 and disabled dev-session 404. Vercel reported zero runtime warnings, errors or fatal events and zero HTTP 5xx responses from 15:55:35 to 16:00:28 IST.
- Live Chrome displayed the Arcade 2D Open Field selector at 390 × 844. Co-op offered Play with bot and explained the server requirement for friend invites. At 844 × 390 the team started with 72 enemies in Swarm. The score reached six team kills with 66 remaining. Pause showed both players paused and the teammate on the map. Modern 3D Indian Wedding started with nine enemies, First Light and Dhol blast. Returned to the map selector with Classic, sound and viewport restored. No browser errors appeared.

## Limits and cleanup

The owner database comparison could not run because the direct connection failed. No signed-in Lounge or microphone checks, physical phones or hosted human invites were tested. Human co-op requires the private LAN server.

Removed only the verified generated upload clone at `.vercel/llship/provider/work-lastlocal15/games` (393,932 KiB allocated). The source is retained in last-local-duo-v15 and origin/main. The operator can regenerate the signed files from the pinned package. Kept private release receipts, the attempt marker and small QA logs in the isolated checkout. This verification record stays local.
