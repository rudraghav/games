import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { mapRoom } from '@games/api-client/mappers';
import { quizDetails, type Action, type ActionOption } from '@games/api-client';
import { games, gameById } from '@games/api-client/catalog';
import { fixtures } from '@/stories/generated/rooms';
import { midgameScenarios } from '@/stories/generated/midgame-scenarios';
import { QuizTable } from '@/games/quiz-night/QuizTable';
import { pickCounts, pickWords, standings } from '@/games/quiz-night/quiz-view';
import { tableRegistry } from '@/games/registry';
import { pendingPlayerIds, turnState } from '@/games/shared/turn-state';
import { occasionGames } from '@/features/lounge/occasions';
import { findGames, teamGames } from '@/features/lounge/catalogue-search';
import { tutorialLessons } from '@/shared/tutorial/lessons';
import {
  isQuizSettings,
  quizLength,
  toggleQuizCategory,
  withQuizLength,
} from '@/shared/quiz-settings';

const smallest = fixtures.find((item) => item.label === 'Quiz night · minimum seats')!;
const largest = fixtures.find((item) => item.label === 'Quiz night · maximum seats')!;
const base = mapRoom(largest.room);
const selfId = largest.selfId;
const others = base.members.filter((member) => member.id !== selfId).map((member) => member.id);
const detail = base.game!.detail as Record<string, unknown>;
const question = detail.question as { options: string[]; double: boolean };

const option = (label: string, value: Partial<Action>): ActionOption => ({
  label,
  value: {
    type: '',
    card: '',
    target: '',
    color: '',
    choice: '',
    amount: 0,
    slot: 0,
    cards: [],
    groups: [],
    ...value,
  } as Action,
  input: null,
  minimum: null,
  maximum: null,
  step: 1,
  eligibleCards: [],
});
const answers = question.options.map((text, index) =>
  option(text, { type: 'answer', choice: String(index) }),
);
const revealNow = option('Reveal the answer', { type: 'reveal' });
const next = option('Next question', { type: 'next' });

function matchWith(change: Record<string, unknown>, actions: ActionOption[], phase = 'question') {
  return {
    ...base.game!,
    phase,
    currentPlayer: phase === 'question' ? base.game!.currentPlayer : null,
    actions,
    detail: { ...detail, ...change },
  };
}

function render(change: Record<string, unknown>, actions: ActionOption[], phase = 'question') {
  return renderToStaticMarkup(
    <QuizTable
      room={base}
      match={matchWith(change, actions, phase)}
      selfId={selfId}
      pending={false}
      onAction={() => undefined}
    />,
  );
}

/** A reveal where the viewer was first and right, one seat was wrong and one never answered. */
function revealed(double = false) {
  const picks = Object.fromEntries(base.game!.players.map((player) => [player.id, 1]));
  picks[others[0]] = 2;
  picks[others[1]] = null as unknown as number;
  const points = Object.fromEntries(
    base.game!.players.map((player) => [player.id, picks[player.id] === 1 ? 100 : 0]),
  );
  points[selfId] = double ? 300 : 150;
  const answered = base.game!.players.map((player) => player.id).filter((id) => id !== others[1]);
  return {
    question: { ...(detail.question as object), double },
    answered,
    my_answer: 1,
    reveal: {
      number: 1,
      id: (detail.question as { id: string }).id,
      correct: 1,
      picks,
      answered,
      first_correct: selfId,
      points,
      double,
    },
    scores: points,
    correct_counts: Object.fromEntries(
      Object.entries(points).map(([id, value]) => [id, value ? 1 : 0]),
    ),
  };
}

describe('Quiz night projection', () => {
  it('parses both seat limits and refuses a stray answer or pick before the reveal', () => {
    for (const fixture of [smallest, largest]) {
      const data = quizDetails(fixture.room.game!.detail);
      expect(data.question.options).toHaveLength(4);
      expect(data.reveal).toBeNull();
      expect(data.myAnswer).toBeNull();
    }
    expect(base.game!.players).toHaveLength(20);
    expect(() =>
      quizDetails({ ...detail, question: { ...(detail.question as object), answer: 2 } }),
    ).toThrow();
    expect(() => quizDetails({ ...detail, picks: {} })).toThrow();
    expect(() => quizDetails({ ...detail, my_answer: 4 })).toThrow();
  });

  it('every legally reached mid-game projection parses', () => {
    const quiz = midgameScenarios.filter((item) => item.game === 'quiz-night');
    expect(quiz.length).toBeGreaterThan(2);
    for (const item of quiz) {
      quizDetails(item.room.game!.detail);
      quizDetails(item.next.game.detail);
    }
  });

  it('ranks equal totals together and names picks in words', () => {
    const data = quizDetails({ ...detail, ...revealed() });
    const rows = standings(data, base.game!.players);
    expect(rows[0]).toMatchObject({ id: selfId, rank: 1, total: 150, first: true });
    expect(rows[1].rank).toBe(2);
    const tied = rows.filter((row) => row.total === 100);
    expect(new Set(tied.map((row) => row.rank))).toEqual(new Set([2]));
    expect(pickWords(rows[0])).toBe('B, right');
    expect(pickWords(rows.find((row) => row.id === others[0])!)).toBe('C, wrong');
    expect(pickWords(rows.find((row) => row.id === others[1])!)).toBe('No answer');
    expect(pickCounts(data)).toEqual([0, 18, 1, 0]);
  });
});

describe('Quiz night table', () => {
  it('registers for the quiz family', () => {
    expect(tableRegistry['quiz-night']).toBe(QuizTable);
  });

  it('shows the question, four whole-row answers and no filled button while answering', () => {
    const html = render({}, answers);
    expect(html).toContain('class="quiz-question"');
    for (const [index, text] of question.options.entries())
      expect(html).toContain(`${'ABCD'[index]}. </span>${text.replace(/&/g, '&amp;')}`);
    expect(html.match(/<button type="button" class="quiz-option__button"/g)).toHaveLength(4);
    expect(html).toContain('0 of 20 answered');
    expect(html).not.toContain('button--primary');
    expect(html).not.toContain('Right answer');
    expect(html).not.toContain('Reveal now');
  });

  it('marks who has answered with a tick, offers Reveal now, and never says what they picked', () => {
    const answered = [others[0], others[2]];
    const html = render({ answered, my_answer: 3 }, [revealNow]);
    expect(html).toContain('2 of 20 answered');
    expect(html).toContain('Reveal now');
    expect(html).toContain('still answering would score nothing');
    expect(html).toContain('Your answer');
    // Two seats carry the tick, and say "Answered" in words.
    expect(html.match(/class="seat-badge">✓</g)).toHaveLength(2);
    expect(html.match(/>\d+ pts · Answered</g)).toHaveLength(2);
    // The answered seats' picks are nowhere: only the viewer's own choice is marked.
    expect(html.match(/data-state="chosen"/g)).toHaveLength(1);
    expect(html).not.toContain('class="quiz-option__button" disabled');
    // A locked-in viewer may still reveal, but it is not their decision.
    const state = turnState(matchWith({ answered: [selfId] }, [revealNow]), base, selfId);
    expect(state.label).toBe('Your choice is locked');
    expect(pendingPlayerIds(matchWith({ answered: [selfId] }, [revealNow]))).toHaveLength(19);
  });

  it('reveals the right option, each pick and points in words, with Next question as the one filled button', () => {
    const html = render(revealed(), [next], 'reveal');
    expect(html).toContain('Right answer · your pick');
    expect(html).toContain('18 picks');
    expect(html).toContain('You were first with the right answer (+50).');
    expect(html).toContain('B, right');
    expect(html).toContain('C, wrong');
    expect(html).toContain('No answer');
    expect(html).toContain('+150, first');
    expect(html.match(/button--primary/g)).toHaveLength(1);
    expect(html).toContain('Next question');
    expect(html).toContain('This question');
  });

  it('labels the double-points final and the final scores with the winner', () => {
    const final = render({ question: { ...(detail.question as object), double: true } }, answers);
    expect(final).toContain('Final question · double points');
    expect(final).toContain('counts ×2');
    const finished = renderToStaticMarkup(
      <QuizTable
        room={base}
        match={{ ...matchWith(revealed(true), [], 'finished'), winners: [selfId] }}
        selfId={selfId}
        pending={false}
        onAction={() => undefined}
      />,
    );
    expect(finished).toContain('Final scores');
    expect(finished).toContain('Winner');
    expect(finished).toContain('+300, first');
    expect(finished).not.toContain('button--primary');
  });
});

describe('Quiz night settings and catalogue', () => {
  const quiz = gameById('quiz-night');
  it('writes one length as both switches and keeps a category on', () => {
    expect(isQuizSettings(quiz.settings)).toBe(true);
    expect(isQuizSettings(gameById('uno').settings)).toBe(false);
    expect(quizLength(quiz.settings, {})).toBe(10);
    expect(withQuizLength({}, 15)).toEqual({ questions_15: true, questions_20: false });
    expect(quizLength(quiz.settings, withQuizLength({}, 20))).toBe(20);
    expect(quizLength(quiz.settings, { questions_15: true, questions_20: true })).toBe(20);
    const keys = quiz.settings
      .map((setting) => setting.key)
      .filter((key) => !/questions/.test(key));
    let values: Record<string, boolean> = {};
    for (const key of keys.slice(1)) values = toggleQuizCategory(quiz.settings, values, key, false);
    expect(values[keys[1]]).toBe(false);
    // The last category on stays on.
    expect(toggleQuizCategory(quiz.settings, values, keys[0], false)).toBe(values);
  });

  it('sits on the party shelf, in For teams and in Quick with bots, and is found as trivia', () => {
    const ids = (occasion: Parameters<typeof occasionGames>[0]) =>
      occasionGames(occasion, games).map((game) => game.id);
    expect(ids('friends')).toContain('quiz-night');
    expect(ids('teams')).toContain('quiz-night');
    expect(teamGames).toContain('quiz-night');
    expect(ids('quick-bots')).toContain('quiz-night');
    expect(findGames(games, 'trivia', 0, 'all').map((game) => game.id)[0]).toBe('quiz-night');
    expect(Object.keys(tutorialLessons['quiz-night'].actions).sort()).toEqual([
      'answer',
      'next',
      'reveal',
    ]);
  });
});
