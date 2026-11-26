# Quiz night table

`QuizTable` renders family `quiz` (game `quiz-night`, 2–20 players). The rules,
actions and the exact `detail` keys are in `backend/app/games/quiz_night/README.md`;
`quizDetails` in `@games/api-client` validates them strictly: before a reveal an
unexpected key (a correct index, another seat's pick) is refused, not shown.

## What the table shows

- **Seats** (`PlayerStrip`): points and a ✓ with "Answered" while a question
  is open (who has answered, never what; a seat still answering keeps the
  strip's pending dot); after a reveal, points and
  "+N" or "no points" for that question. `pendingPlayerIds` treats the
  unanswered seats as pending, so the notice says who is still answering and a
  seat that has answered reads "Your choice is locked".
- **The question**: "Question N of T", its category, and an ochre "Final
  question · double points" chip on the last one; the text is a large heading.
- **Answers**: four whole-row buttons lettered A–D (56px, two columns from
  640px). Only the offered `answer` actions are buttons; after answering, the
  four rows are static and the viewer's own shows "Your answer". No answer is a
  filled button.
- **Reveal now**: a secondary button whenever `reveal` is offered (someone has
  answered), with a line saying how many are still answering and that they
  would score nothing. **Next question** is the one filled button in a reveal.
- **The reveal**: the right option ticked with "Right answer" (and "your pick"
  if it was), a wrong own pick crossed with "Your pick", and "N picks" under
  every option. A line names who was first with the right answer.
- **Scores**: a table of every seat, highest total first (equal totals share a
  rank); after a reveal a "This question" column says "B, right · +150, first",
  "C, wrong" or "No answer". At the end it is "Final scores" with "Winner" chips.

`quiz-view.ts` holds the pure helpers (answer options by index, standings,
pick counts and wording). Nothing is inferred: picks, points, first-correct and
totals are the server's.

## Room setup

`shared/QuizSettingsFields` shows the two length switches as one 10 / 15 / 20
choice and the eight categories as checkboxes that keep the last one on;
`shared/quiz-settings` writes both switches together. The lobby sums the room
up with `quizSummary` ("10 questions · All categories").

## Checks

`apps/web/src/tests/quiz-night.test.tsx` (parser, standings, question, locked,
reveal, final and settings) and `tests/browser/quiz-night.spec.ts` (two friends
with secrecy checks, a 20-seat lobby and table at 320px, one person against bots
to the final result). The tutorial driver is `tests/browser/quiz-night-tutorial-player.ts`.
