import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { VenueGuide, type Activity } from './VenueGuide';
import { LoungeWorld } from './lounge-world';
import { layoutFor } from './model/destinations';
import { placeAt, stops, type Venue } from './model/venues';

function render(
  zone: Venue,
  activity: NonNullable<Activity> = 'guide',
  at = { x: -5.35, z: -7.64 },
) {
  const world = new LoungeWorld(layoutFor(zone));
  world.position = at;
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
  // You are already in the loft: it says so, and has nothing to walk to.
  for (const stop of stops.frat)
    expect(html.split('aria-label="Walk to ' + stop.name + '"')).toHaveLength(
      stop.id === 'loft' ? 1 : 2,
    );
  expect(html.split('You’re here')).toHaveLength(2);
});
it('skips room navigation for one stop or the festival', () => {
  for (const html of [render('frat', stops.frat[0]), render('dunes')])
    expect(html).not.toContain('<select');
});

it('says when a button also walks, and only starts at once where you already stand', () => {
  const pong = stops.frat[0];
  const far = render('frat', pong);
  expect(far).toContain('aria-label="Go and play Beer pong"');
  expect(far).toContain('You’re in');
  expect(far).toContain('You stay where you are while you look.');
  const near = render('frat', pong, pong.approach);
  expect(near).toContain('aria-label="Play Beer pong"');
  expect(near).not.toContain('Walk to');
});
it('names where you are in the festival', () => {
  expect(render('dunes', 'guide', { x: 0, z: 3 })).toContain('<strong>Fountain court</strong>');
  expect(render('dunes', 'guide', { x: 8, z: 10 })).toContain('<strong>Open sand</strong>');
  for (const stop of stops.dunes)
    expect(placeAt('dunes', stop.approach), stop.name).toBe(stop.name);
});
