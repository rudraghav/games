'use client';
import { ChoiceGroup } from '@games/ui';
import type { Game } from '@games/api-client/catalog';
import {
  QUIZ_LENGTHS,
  quizCategories,
  quizCategoryOn,
  quizLength,
  toggleQuizCategory,
  withQuizLength,
  type QuizLength,
} from './quiz-settings';

/** Quiz night's room rules: one length choice and the categories in play. */
export function QuizSettingsFields({
  settings: list,
  values,
  onChange,
}: {
  settings: Game['settings'];
  values: Record<string, boolean>;
  onChange: (values: Record<string, boolean>) => void;
}) {
  const categories = quizCategories(list);
  const on = categories.filter((setting) => quizCategoryOn(list, values, setting.key));
  return (
    <>
      <div className="room-setting">
        <span className="field-label">Questions</span>
        <ChoiceGroup
          label="Questions"
          variant="segmented"
          options={QUIZ_LENGTHS.map((length) => ({ value: String(length), label: String(length) }))}
          value={String(quizLength(list, values))}
          onChange={(length) => onChange(withQuizLength(values, Number(length) as QuizLength))}
        />
      </div>
      <fieldset className="room-setting quiz-categories">
        <legend className="field-label">Categories</legend>
        {categories.map((setting) => {
          const checked = quizCategoryOn(list, values, setting.key);
          // The last category on stays on: a quiz needs at least one.
          const last = checked && on.length === 1;
          return (
            <label className="toggle-row" key={setting.key}>
              <input
                type="checkbox"
                checked={checked}
                disabled={last}
                onChange={(event) =>
                  onChange(toggleQuizCategory(list, values, setting.key, event.target.checked))
                }
              />
              {setting.label}
            </label>
          );
        })}
        <p className="small muted">
          {on.length === categories.length
            ? 'All categories are in play.'
            : on.length === 1
              ? 'Keep at least one category on.'
              : `${on.length} of ${categories.length} categories in play.`}
        </p>
      </fieldset>
    </>
  );
}
