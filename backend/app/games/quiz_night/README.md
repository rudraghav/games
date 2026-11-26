# Quiz night

A multiple-choice quiz for a room of friends (`id="quiz-night"`,
`family="quiz"`, 2 to 20 players, competitive). Everyone answers the same
question at the same time; there are no turns. An original implementation:
every question in `questions.py` was written for Games, none is taken from a
quiz site, app or book. `PACK.md` lists the whole pack for skimming.

This README is the contract for the web table.

## Manifest

| Field | Value |
| --- | --- |
| name, subtitle | `Quiz night`, `Everyone answers at once; fastest right answer earns a bonus` |
| minutes, icon, color | `10–20`, `sparkles`, `sky` |
| score | `score_label="Points"`, `score_order="high"` |
| rules_version | `pack-1` |
| seats | 2 to 20 (rooms currently cap lower; see "Seats" below) |

`manifest.rules` holds seven plain sentences.

## Settings

Room settings are booleans, so the length is two switches and the categories
are eight. Present the length as one three-way choice (10 / 15 / 20) that
writes the two switches; present the categories as a multi-select.

| Key | Label | Default | Meaning |
| --- | --- | --- | --- |
| `questions_15` | 15 questions | off | |
| `questions_20` | 20 questions | off | Wins over `questions_15` if both are on. Both off: 10 questions. |
| `general_knowledge` | General knowledge | on | |
| `india` | India | on | |
| `movies_tv` | Movies & TV | on | |
| `music` | Music | on | |
| `sports` | Sports | on | |
| `science_nature` | Science & nature | on | |
| `geography` | Geography | on | |
| `food_drink` | Food & drink | on | |

A question comes only from a category that is on. **All eight off means all
eight on**: the client should prevent that state, but the server never fails a
start over it. Each category has 40 questions, so even one category fills a
20-question match. Questions are dealt round-robin across the chosen
categories in a shuffled order each round, so a default 10-question match
always includes all eight categories. No question repeats in a match.

The match seed decides which questions are asked, their order and the order of
each question's four options. The same seed gives the same match.

## Phases

| Phase | Meaning | Who acts |
| --- | --- | --- |
| `question` | A question is open. | Every seated player who has not answered: one `answer`. Once anyone has answered, every seated player (answered or not) may also `reveal`. |
| `reveal` | The answer, every pick and the points are shown. | Every seated player: `next`. The first press moves everyone on. |
| `finished` | The final question has been revealed. | Nobody. |

When the last seated player answers, the question is revealed at once; nobody
needs to press `reveal`. The final question's reveal ends the match directly
(there is no `next` after it): `phase` is `finished` and `detail.reveal` still
holds that final reveal for the results screen.

`current_player` is a hint only. In `question` it is the first seat (in seat
order) that has not answered; in `reveal` and `finished` it is `null`, because
anyone may act. Do not show it as "X's turn".

## Actions

None uses an input kind: send the action exactly as it is offered.

| Type | Fields | Label | When |
| --- | --- | --- | --- |
| `answer` | `choice` = `"0"`, `"1"`, `"2"` or `"3"` | the option's text | `question`, once per player per question. The digit indexes `detail.question.options`. |
| `reveal` | none | `Reveal the answer` | `question`, once at least one player has answered and not everyone has. Unanswered players score nothing on that question. |
| `next` | none | `Next question` | `reveal`, any seated player. |

A second `answer` from the same player, an option outside 0–3, `reveal` before
anyone has answered and `next` outside `reveal` are all rejected and change
nothing. A spectator (not seated) is offered nothing.

## Scoring

| Event | Points |
| --- | --- |
| Correct answer | 100 |
| First correct answer on the question | +50 (150 in all) |
| Final question | everything on it ×2 (200, or 300 for the first correct) |
| Wrong or no answer | 0 |

"First" is the server's order of receipt among the **correct** answers: a
wrong answer that came in earlier does not take the bonus. Highest total wins;
equal highest totals share the win. Points are added at the reveal.

## What a player sees

`players[]` has `id`, `count` (questions answered correctly so far) and
`score`. `hand` and `community` are empty. `draw_count` is the number of
questions left after this one. `detail` holds exactly these keys in every
phase:

| Key | Shape | Notes |
| --- | --- | --- |
| `question` | `{number, total, id, category, category_label, text, options, double}` | The current question (in `finished`, the last one). `number` counts from 1. `options` is four strings in this match's order. `double` is true on the final question: say so. There is no correct index here. |
| `answered` | `[player id]` | Who has answered this question, in the order they did. Never what they picked. |
| `my_answer` | `int` or `null` | The viewer's own pick for this question; `null` before they answer and for spectators. |
| `reveal` | `null`, or the reveal below | `null` in `question`. |
| `scores` | `{player id: int}` | Totals so far. |
| `correct_counts` | `{player id: int}` | Same as `players[].count`. |
| `categories` | `[category key]` | The categories in play, in settings order. |
| `scoring` | `{answer_points: 100, first_bonus: 50, final_multiplier: 2}` | For the rules panel. |

The reveal, in `reveal` and `finished`:

| Key | Shape | Notes |
| --- | --- | --- |
| `number`, `id` | `int`, `str` | Which question. |
| `correct` | `0`–`3` | Index into `question.options`. |
| `picks` | `{player id: 0–3 or null}` | Every seat; `null` for no answer (revealed early). |
| `answered` | `[player id]` | Order of answers. |
| `first_correct` | player id or `null` | Who took the bonus. |
| `points` | `{player id: int}` | Points from this question, already doubled on the final one. |
| `double` | `bool` | True for the final question. |

What changes at reveal: `phase` becomes `reveal` (or `finished`), `reveal`
fills in, `scores`, `correct_counts` and `players[].score/count` include the
question, and every player's actions become `next`.

`message` speaks to the viewer: `Choose your answer.`, `Answer locked in.
Waiting for the others.`, `Everyone is answering.` (a spectator), with `
Final question: points count double.` added on the final question;
`The answer is <option>. Move on when everyone is ready.` in `reveal`; and
`That was the final question. Highest total wins.` at the end.

## What the server keeps to itself

Before a reveal, the correct index (`questions[i].answer` in the saved state)
and every other player's pick (`picks`) are in no projection, action label,
message, log or history entry. A view never depends on them: tests change both
in a saved state and compare every other seat's projection byte for byte. The
questions still to come are never sent either. Public history uses fixed
wording only (`Answered`, `Revealed the answer`, `Moved to the next question`)
and never names an option, even after the reveal.

The question pack itself is public game content, shipped with the server like
a printed quiz book. A question's `id` and text are both on the table.

## Bots and pacing

A bot reads its own view and the printed pack, like a person who knows their
trivia; it never reads match state. It knows the answer with chance 0.45
(easy), 0.70 (medium) or 0.88 (hard), and otherwise picks one of the three
wrong options at random. The usual level "slip" is not added on top. A bot
never reveals while it can still answer, and presses `next` after a review.

Room pacing (`app/rooms/bots.py`): each bot answers a question 3 to 9 seconds
after it appears, a time fixed per bot and question, so bots answer one by one
over a few seconds. A bot that has answered waits 25 seconds before it reveals
for the table, so a person has a fair while to answer. A bot waits 6 seconds on
a reveal before `next`. A person can do any of these sooner. Details are in
`app/bots/README.md`.

## Seats

The manifest allows 20 players. Rooms are capped elsewhere today, so a room for
this game cannot yet seat more than the room-wide limit (10 at the time of
writing). Nothing in the engine, bots or history needs changing for 20 seats.

## States worth a tutorial step

1. A fresh question with four options and nobody answered.
2. Answered and waiting, with others' answered ticks and `Reveal the answer`.
3. A reveal: the right option, each player's pick, who was first, points.
4. The final question, marked double.
5. A reveal made early, with someone's pick `null`.

## Tests

`tests/test_quiz_night.py`: the pack's shape (8 × 40, unique ids and texts, four
distinct options, lengths) and that `PACK.md` matches it; settings for length
and categories; seed determinism and option shuffling; legal actions per
phase; simultaneous answers; double answers and other rejected actions; reveal
by the last answer and by `reveal`; scoring with the first-correct bonus, the
double final question and shared wins; the view shape; no view depending on
the correct index or another's pick before the reveal; fixed history wording;
bot accuracy per level, random wrong picks, bots reading only their view; a
20-bot, 20-question match at each level; and the scheduler's answer times,
reveal patience and review pause. `tests/test_parlour_rooms.py` plays one
person against bots over HTTP (with settings) and fills the largest room the
room service allows with bots, checking every response before each reveal.
