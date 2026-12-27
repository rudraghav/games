# Last Local V20 production verification

On 27 December 2026 the personal Games repository advanced from 1c800d4 to [c8cced6](https://github.com/rudraghav/games/commit/c8cced6a68db7a9b4071af6bd2b0f2d9e5991605) on main. [Last Local](https://games-seven-black.vercel.app/games/last-local) is live on Vercel deployment dpl_FXhE6eABWVdBur5TVzchqjVfz4GG in bom1.

## Combat measurements

The [reproduction guide](../../../apps/web/src/games/last-local/README.md#combat-and-performance-checks) describes the two separate workloads. Lower times are better.

| Workload | V19 | V20 |
| --- | ---: | ---: |
| Busy simulation median, microseconds per step | 287.25 | 96.25 |
| Busy simulation p95, microseconds per step | 432.08 | 180.71 |
| Open Field browser p95, ms | 1.4 | 1.2 |
| Indian Wedding WebGL browser p95, ms | 1.7 | 1.4 |
| Median field setup, ms | 12 | 7 |
| Median display interval on both maps, ms | 8.3 | 8.3 |

The Node 26.8.1 arm64 profile used three runs of 2,160 steps each, including 1,967 busy steps. The table gives the median of the three runs. The independent earlier V20 profile measured 178.17 microseconds at busy p95. The final rerun at 180.71 is used above. This measures simulation work only.

In the browser each comparison alternated versions three times at the same viewport, with 180 measured frames per run. The Open Field runs finished with 158 live enemies and 36 kills on a 2530 × 1423 surface. The Wedding runs ended with 125 live enemies and 14 kills at 2065 × 1161. The p95 series for Open Field was 1.4, 1.3, 1.4 ms before and 1.5, 1.1, 1.2 ms after. Wedding was 2.2, 1.6, 1.7 ms before and 1.7, 1.4, 1.4 ms after. These short desktop samples overlap and show no measurable change in display refresh. They cover CPU time through draw submission and exclude GPU completion, live input, audio and DOM controls. Early instrumented Tokyo tests with Neon Sign averaged 857 versus 588 sampled Canvas paint calls. The draw counters were off for the timing comparisons.

## Local checks

- The final stable frontend and tooling check passed. 1,904 tests across 154 files, including 825 Last Local tests in 40 files. TypeScript, ESLint, changed source formatting, browser spec types, render fixture types, tooling tests and 54-page production build passed. Lounge first load measured 342.2 KB gzip and textures 1001.3 KB, below the 1024 KB limit.
- The full 34-map sweep and three seeded Night Bazaar Siege replays were byte-identical to V19. Each replay completed 15 rounds with 4,316 kills and six bosses. The existing two-client loopback check passed, including bot team wipe, pause, origin and seat checks. No wider co-op service was added.
- Local production catalogue and game entry were checked at widths of 320, 390, 768, 1024 and 1440. At 320 × 568 the reload button was 134 × 52, swap and pause each 64 × 44, and dodge 54 × 54. The 390-wide Armory showed two columns, allowed filtering to lasers and test-firing Tripwire. A held trigger spent ammunition in both editions. Rotation paused the game and Resume kept the wave.
- A local browser fixture simulated touch events, stubbing pointer capture because the browser supplies no native pointer for synthetic events. Open Field manual and automatic runs stopped firing on lift, quick reloaded from partially empty to 30 and swapped to Keepsake. Checked portrait and landscape including 320 × 568 and 852 × 393 after the final change. Forced WebGL loss suspended the run, replaced the surface with a working Canvas renderer and resumed it.

## Production checks

- Personal GitHub main matched the application commit after a fast-forward. Production verification covered 7,321 staged files, 6,794 identical runtime inputs before and after, the alias and region, signed voice assets and unchanged project settings. No changes in Lounge source, backend, release scripts, app routes or public assets relative to V19. The party-social checkout remained at 7131f7a.
- One production deployment. All 123 hosted HTTP checks returned the expected results, with 118 successful 200s, one expected 401 and four expected 404s. The Games home, game and Lounge routes also returned 200. Vercel returned zero runtime warnings, errors or fatal records and zero 5xx requests for this deployment in the 10:50:26–10:56:06 UTC window.
- Opened Last Local from the public catalogue and read the V20 combat guide. Played Indian Wedding Modern, then Open Field Arcade at 390 × 844. Confirmed the low-magazine marks at four rounds, a hit bearing, four kills, reload, swap, dodge, pause and resume. Bot practice reached seven team kills. Restored the initial Modern Classic selection. No browser console errors in the checked game or cabinet sessions.
- Entered the salon as a guest, opened Quick join → Last Local arcade → Play solo or with a bot, read the new guide, fired six rounds in Indian Wedding and returned via Pause → Map select → Back to lounge. The salon map was active again.

## Limits and cleanup

Synthetic touches and desktop viewport sizes cannot establish physical touch latency, battery use, haptics, speaker quality or long-session thermal performance. Native standalone Chromium could not launch here. UI checks used the in-app browser. Private signed-in parties, a separate live multiplayer table and multi-account hosted play were outside these checks. The optional read-only owner data comparison failed at database DNS resolution. No schema or data migration ran.

Stopped both local servers, closed temporary tabs and removed the temporary environment link. After confirming ownership, references, clean Git state, signed assets, no open files or linked targets, removed the upload clone (394,176 KiB), build (240,968 KiB), browser fixtures (26,692 KiB), V19 comparison sources (4,104 KiB) and four disposable files (16 KiB). Retained the active development checkout, shared dependencies, small QA logs, release receipts and pinned verifier for subsequent releases. The machine-wide browser snapshot was unavailable. Task listeners and open files were checked directly.
