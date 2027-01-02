import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SantaRename } from './SantaRename';

it('opens with the current name, a label of its own and both ways out', () => {
  const html = renderToStaticMarkup(
    <SantaRename
      id="santa-group-rename-7"
      label="New name for the group The Patels"
      saveLabel="Save group name"
      value="The Patels"
      limit={24}
      onSave={() => undefined}
      onClose={() => undefined}
    />,
  );
  expect(html).toContain(
    '<label class="sr-only" for="santa-group-rename-7">New name for the group The Patels</label>',
  );
  expect(html).toMatch(/<input[^>]*id="santa-group-rename-7"[^>]*maxLength="24"/i);
  expect(html).toContain('value="The Patels"');
  expect(html).toContain('aria-label="Save group name"');
  expect(html).toContain('aria-label="Cancel renaming"');
});
