import { expect, type Locator } from '@playwright/test';

/** The whole action is inside Deal's decision panel and nothing covers it. */
export async function exposedAction(action: Locator) {
  // Scroll boundaries round by fractions of a pixel. Keep the actual control
  // inside its panel and hit-test both ends so footer occlusion still fails.
  await expect(action).toBeInViewport({ ratio: 0.99 });
  expect(
    await action.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const panel = element.closest('.table-decision-panel')!.getBoundingClientRect();
      return (
        box.top >= panel.top &&
        box.bottom <= panel.bottom &&
        box.left >= panel.left &&
        box.right <= panel.right &&
        [box.top + 2, box.bottom - 2].every((y) =>
          element.contains(document.elementFromPoint(box.left + box.width / 2, y)),
        )
      );
    }),
    'The complete action is inside the panel and unobscured',
  ).toBe(true);
}
