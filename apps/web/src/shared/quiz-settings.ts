import type { Game } from '@games/api-client/catalog';

/**
 * Quiz night stores its length as two switches and its categories as eight
 * (backend/app/games/quiz_night/README.md). The room setup shows one 10 / 15 / 20
 * choice and a category list that always keeps at least one category on.
 */
export const QUIZ_LENGTHS = [10, 15, 20] as const;
export type QuizLength = (typeof QUIZ_LENGTHS)[number];
const LENGTH_KEYS = { questions_15: 15, questions_20: 20 } as const;

type Settings = Record<string, boolean>;
type SettingList = Game['settings'];

export const isQuizSettings = (settings: SettingList) =>
  settings.some((setting) => setting.key === 'questions_20');

const value = (list: SettingList, values: Settings, key: string) =>
  values[key] ?? list.find((setting) => setting.key === key)?.default ?? false;

/** The match length the switches describe: 20 wins over 15; both off is 10. */
export function quizLength(list: SettingList, values: Settings): QuizLength {
  if (value(list, values, 'questions_20')) return 20;
  if (value(list, values, 'questions_15')) return 15;
  return 10;
}

/** Both switches for one length, so the saved settings never disagree. */
export function withQuizLength(values: Settings, length: QuizLength): Settings {
  return { ...values, questions_15: length === 15, questions_20: length === 20 };
}

export const quizCategories = (list: SettingList) =>
  list.filter((setting) => !(setting.key in LENGTH_KEYS));

/** Turn a category on or off, but never the last one that is on. */
export function toggleQuizCategory(
  list: SettingList,
  values: Settings,
  key: string,
  on: boolean,
): Settings {
  const chosen = quizCategories(list).filter((setting) => value(list, values, setting.key));
  if (!on && chosen.length === 1 && chosen[0].key === key) return values;
  return { ...values, [key]: on };
}

export const quizCategoryOn = (list: SettingList, values: Settings, key: string) =>
  value(list, values, key);

/** The room's quiz in one line for the lobby: "10 questions · All categories". */
export function quizSummary(list: SettingList, values: Settings) {
  const categories = quizCategories(list);
  const on = categories.filter((setting) => value(list, values, setting.key));
  const which =
    on.length === categories.length || on.length === 0
      ? 'All categories'
      : on.length <= 3
        ? on.map((setting) => setting.label).join(', ')
        : `${on.length} categories`;
  return `${quizLength(list, values)} questions · ${which}`;
}
