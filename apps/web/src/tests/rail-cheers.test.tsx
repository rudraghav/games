import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FLY_MS, RailCheers, laneOf, takeFresh } from '@/features/room/RailCheers';
import { isBackendRoute } from '@/lib/backend-routes';

const cheer = (id: string, emoji = '🎉') => ({ id, emoji });

describe('cheers from the rail', () => {
  it('records the first view without flying it, so a reload never replays a cheer', () => {
    const first = takeFresh(null, [cheer('a'), cheer('b')], 0);
    expect(first.fresh).toEqual([]);
    expect([...first.known]).toEqual(['a', 'b']);
  });

  it('flies each new cheer once, in its own steady lane', () => {
    const first = takeFresh(null, [cheer('a')], 0);
    const second = takeFresh(first.known, [cheer('a'), cheer('b', '🔥'), cheer('c', '👏')], 1000);
    expect(second.fresh.map((c) => [c.id, c.emoji])).toEqual([
      ['b', '🔥'],
      ['c', '👏'],
    ]);
    expect(second.fresh.every((c) => c.lane === laneOf(c.id) && c.until === 1000 + FLY_MS)).toBe(
      true,
    );
    // The same view again (the next refresh) flies nothing.
    expect(takeFresh(second.known, [cheer('b'), cheer('c')], 2000).fresh).toEqual([]);
  });

  it('spreads cheers over four lanes', () => {
    const lanes = new Set(Array.from({ length: 40 }, (_, i) => laneOf(`cheer-${i}`)));
    expect([...lanes].sort()).toEqual([0, 1, 2, 3]);
  });

  it('draws nothing and announces nothing before a cheer arrives', () => {
    const html = renderToStaticMarkup(<RailCheers cheers={[cheer('a')]} />);
    expect(html).not.toContain('rail-cheer"');
    expect(html).not.toContain('From the rail');
    expect(html).toContain('role="status"');
  });

  it('reaches the server only as a POST to a lounge table', () => {
    expect(isBackendRoute('v1/lounge/zones/salon/tables/t3/cheers', 'POST')).toBe(true);
    expect(isBackendRoute('v1/lounge/zones/salon/tables/t3/cheers', 'GET')).toBe(false);
    expect(isBackendRoute('v1/lounge/zones/salon/tables/x/cheers', 'POST')).toBe(false);
  });
});
