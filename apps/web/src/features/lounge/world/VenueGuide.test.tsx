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
it('offers only the walk to a place you simply step into, and says so for every room seen from above', () => {
  for (const zone of ['beach', 'fair', 'lodge'] as const) {
    const html = render(zone, 'guide', { x: 0, z: 40 });
    expect(html).toContain('Places</h2>');
    for (const stop of stops[zone]) {
      const [, row] = html.split('aria-label="Walk to ' + stop.name + '"');
      expect(row, stop.name).toBeDefined();
      // The telescope needs a map to look at, and this list has none.
      const acts = stop.action && stop.id !== 'telescope';
      expect(row.split('</article>')[0].includes('<button'), stop.name).toBe(Boolean(acts));
    }
  }
});
it('goes straight to what a place does when you stand there', () => {
  const [fire] = stops.beach;
  expect(render('beach', fire, fire.approach)).not.toContain('Go and');
  const far = render('beach', fire, { x: 20, z: 12 });
  expect(far).toContain('Go and toast a marshmallow');
  expect(far).toContain('Walk to Bonfire');
});
