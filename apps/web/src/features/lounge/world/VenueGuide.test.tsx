import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { VenueGuide, type Activity } from './VenueGuide';
import { LoungeWorld } from './lounge-world';
import { layoutFor } from './model/destinations';
import { stops, type Venue } from './model/venues';

function render(zone: Venue, activity: NonNullable<Activity> = 'guide') {
  const world = new LoungeWorld(layoutFor(zone));
  world.position = { x: -5.35, z: -7.64 };
  return renderToStaticMarkup(
    <VenueGuide
      zone={zone}
      world={world}
      activity={activity}
      instant
      close={() => {}}
      onServe={() => {}}
    />,
  );
}
it('shows the current room and links the four jump choices to focusable headings', () => {
  const html = render('frat');
  expect(html).toContain('<strong>Vinyl loft</strong>');
  const options = [...html.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)];
  expect(options.map((m) => m[2])).toEqual(['Downstairs', 'Game rooms', 'Upstairs', 'Backyard']);
  for (const [, id, name] of options)
    expect(html).toContain('<h3 id="' + id + '" tabindex="-1">' + name + '</h3>');
  for (const stop of stops.frat)
    expect(html.split('aria-label="Walk to ' + stop.name + '"')).toHaveLength(2);
});
it('skips room navigation for one stop or the festival', () => {
  for (const html of [render('frat', stops.frat[0]), render('dunes')])
    expect(html).not.toContain('<select');
});
