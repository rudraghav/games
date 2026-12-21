import { describe, expect, it, vi } from 'vitest';
import { maps } from '@/games/last-local/maps';
import { guns } from '@/games/last-local/weapons';
import { contracts } from '@/games/last-local/contracts';
import { advanceBoard, startBoard, records, boardRows, stars } from '@/games/last-local/board';
import { createState } from '@/games/last-local/simulation';
import { cue } from '@/games/last-local/sim-model';

describe('Destination contracts', () => {
  it('has 84 separate titles in stable slots across all horde sizes', () => {
    const names = new Set<string>();
    for (const a of maps) {
      const goals = contracts(a, false);
      const swarm = contracts(a, true);
      expect(goals.length).toBe(3);
      expect(swarm.map((g) => g.name)).toEqual(goals.map((g) => g.name));
      for (const g of goals) {
        names.add(g.name);
        expect(g.hint.length).toBeGreaterThan(6);
        expect(g.target).toBeGreaterThan(0);
      }
      expect(a.hazards.some((h) => 'hazard' in goals[0] && goals[0].hazard === h.kind)).toBe(true);
    }
    expect(names.size).toBe(84);
  });
  it('tracks a shot inside the active dance floor, and pays concurrent goals only once', () => {
    const s = createState(maps[0], guns[0], 134);
    const board = startBoard(s);
    s.player.x = 29;
    s.player.y = 14.5;
    cue(s, 'shot', s.player);
    expect(advanceBoard(s, board)).toBeUndefined();
    s.time = 5;
    expect(advanceBoard(s, board)).toContain('First dance');
    s.cues.length = 0;
    s.special.usedAt = 5;
    s.run.elites = 2;
    expect(advanceBoard(s, board)).toContain('+40 scrap');
    expect(stars(board.mask)).toBe(3);
    expect(advanceBoard(s, board)).toBeUndefined();
    expect(s.player.scrap).toBe(60);
    expect(boardRows(s.map, false, 0, { s, board }).match(/Paid/g)).toHaveLength(3);
  });
  it('excludes kills on an earlier tour stop and tracks multi-run stars even with blocked storage', () => {
    const s = createState(maps[0], guns[0], 44, true);
    s.run.elites = 10;
    const board = startBoard(s);
    expect(advanceBoard(s, board)).toBeUndefined();
    s.run.elites = 13;
    expect(advanceBoard(s, board)).toContain('Quiet the band');
    expect(board.mask).toBe(4);
    vi.stubGlobal('localStorage', {
      getItem() {
        throw Error();
      },
      setItem() {
        throw Error();
      },
    });
    try {
      const ledger = records();
      ledger.add(s.map.id, 4);
      ledger.add(s.map.id, 2);
      expect(ledger.read(s.map.id)).toBe(6);
      expect(ledger.read(maps[1].id)).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('stores only validated progress and merges other tabs', () => {
    const stored = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => stored.get(k) ?? '999',
      setItem: (k: string, v: string) => stored.set(k, v),
    });
    try {
      const a = records(),
        b = records();
      expect(a.read('bali')).toBe(0);
      a.add('bali', 2);
      b.add('bali', 1);
      expect(records().read('bali')).toBe(3);
      expect(a.read('bali')).toBe(3);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
