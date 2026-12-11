import { readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CUES, CueGuard, MAX_WAIT_MS, REPEAT_MS, SOUND_GAP_MS } from './sound-cues';
import { roomCues, type RoomMoment } from './sound-moments';
import { onSoundChoice, setFireLevel, setSounds, soundChoice, soundsOn } from './sound';

const SOUNDS = fileURLToPath(new URL('../../public/sounds/', import.meta.url));

describe('the sound kit', () => {
  it('has a file for every cue, all of them inside the 150 KB budget', () => {
    const files = readdirSync(SOUNDS);
    for (const { file } of Object.values(CUES)) expect(files).toContain(file);
    const bytes = files.reduce((sum, file) => sum + statSync(`${SOUNDS}${file}`).size, 0);
    expect(bytes).toBeLessThanOrEqual(150_000);
  });

  it('keeps small things soft and makes a win the one big sound', () => {
    const loudest = Object.entries(CUES).sort((a, b) => b[1].gain - a[1].gain)[0][0];
    expect(loudest).toBe('win');
    for (const cue of ['tick', 'sit', 'cheer'] as const) expect(CUES[cue].gain).toBeLessThan(CUES.go.gain);
  });
});

describe('the sound guard', () => {
  it('never lets two sounds land within 100 ms: a burst of one plays once, another waits its turn', () => {
    const guard = new CueGuard();
    expect(guard.take('go', 1000)).toEqual({ delay: 0, rate: 1 });
    // The deal arrives with the countdown's last note: it plays, just after.
    expect(guard.take('deal', 1000 + 10)).toEqual({ delay: SOUND_GAP_MS - 10, rate: 1 });
    // The same cue again inside the gap is one burst: silent.
    expect(guard.take('deal', 1000 + SOUND_GAP_MS + 50)).toBeNull();
    expect(guard.take('turn', 1000 + 2 * SOUND_GAP_MS)).toEqual({ delay: 0, rate: 1 });
  });

  it('lets nothing wait so long that it plays late', () => {
    const guard = new CueGuard();
    const cues = ['tick', 'go', 'deal', 'turn', 'ready', 'join', 'arrive', 'sit', 'clink', 'cheer', 'win', 'lose'] as const;
    const slots = cues.map((cue) => guard.take(cue, 0));
    expect(slots.filter(Boolean).every((slot) => slot!.delay <= MAX_WAIT_MS)).toBe(true);
    expect(slots.some((slot) => slot === null)).toBe(true);
  });

  it('steps repeats of one cue up and down a semitone, and starts again after a pause', () => {
    const guard = new CueGuard();
    const semitone = 2 ** (1 / 12);
    const rates = [0, 200, 400, 600].map((at) => guard.take('cheer', at)?.rate);
    expect(rates[0]).toBe(1);
    expect(rates[1]).toBeCloseTo(semitone, 6);
    expect(rates[2]).toBeCloseTo(1 / semitone, 6);
    expect(rates[3]).toBeCloseTo(semitone, 6);
    expect(guard.take('cheer', 600 + REPEAT_MS)?.rate).toBe(1);
    // Another cue is not a repeat.
    expect(guard.take('clink', 600 + REPEAT_MS + 200)?.rate).toBe(1);
  });
});

describe('which changes in a room make a sound', () => {
  const lobby: RoomMoment = {
    roomId: 'r1',
    matchId: null,
    status: 'open',
    playing: false,
    yourTurn: false,
    seated: false,
    ready: false,
    seatedCount: 1,
    won: null,
  };

  it('stays quiet on the first reading of a room, so a reload replays nothing', () => {
    expect(roomCues(null, { ...lobby, playing: true, yourTurn: true, status: 'playing', matchId: 'm1' })).toEqual([]);
    expect(roomCues({ ...lobby, roomId: 'other' }, { ...lobby, seated: true })).toEqual([]);
  });

  it('marks taking a seat, getting ready and someone sitting down at your table', () => {
    expect(roomCues(lobby, { ...lobby, seated: true, ready: true, seatedCount: 2 })).toEqual(['join']);
    const seated = { ...lobby, seated: true, seatedCount: 2 };
    expect(roomCues(seated, { ...seated, ready: true })).toEqual(['ready']);
    expect(roomCues(seated, { ...seated, seatedCount: 3 })).toEqual(['arrive']);
    // Nobody else's chair is yours to hear before you sit at that table.
    expect(roomCues(lobby, { ...lobby, seatedCount: 3 })).toEqual([]);
  });

  it('deals, then says when it is your turn', () => {
    const seated = { ...lobby, seated: true, ready: true, seatedCount: 2 };
    const dealt = { ...seated, status: 'playing', playing: true, matchId: 'm1', yourTurn: true };
    expect(roomCues(seated, dealt)).toEqual(['deal', 'turn']);
    const waiting = { ...dealt, yourTurn: false };
    expect(roomCues(seated, waiting)).toEqual(['deal']);
    expect(roomCues(waiting, { ...waiting, yourTurn: true })).toEqual(['turn']);
    // Still your turn on the next update: no repeat.
    expect(roomCues(dealt, { ...dealt })).toEqual([]);
    // A rematch is a new deal.
    expect(roomCues(dealt, { ...dealt, matchId: 'm2', yourTurn: false })).toEqual(['deal']);
  });

  it('ends with a win or the quiet cadence for players, and nothing for someone who only watched', () => {
    const playing = { ...lobby, seated: true, status: 'playing', playing: true, matchId: 'm1' };
    expect(roomCues(playing, { ...playing, status: 'finished', playing: false, won: true })).toEqual(['win']);
    expect(roomCues(playing, { ...playing, status: 'finished', playing: false, won: false })).toEqual(['lose']);
    expect(roomCues(playing, { ...playing, status: 'finished', playing: false, won: null })).toEqual([]);
    // Abandoned back to the lobby: no result sound.
    expect(roomCues(playing, { ...playing, status: 'open', playing: false, won: null })).toEqual([]);
  });
});

describe('the sound choice', () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.clear();
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => void stored.set(key, value),
      },
    };
  });
  afterEach(() => {
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it('starts unasked and off', () => {
    expect(soundChoice()).toBeNull();
    expect(soundsOn()).toBe(false);
  });

  it('keeps the lounge’s earlier sound switch for someone who turned it on', () => {
    stored.set('games.lounge.settings', JSON.stringify({ vibration: true, sound: true }));
    expect(soundChoice()).toBe('on');
    stored.set('games.lounge.settings', JSON.stringify({ vibration: true, sound: false }));
    expect(soundChoice()).toBeNull();
    // A newer answer wins over the earlier switch.
    stored.set('games.lounge.settings', JSON.stringify({ sound: true }));
    stored.set('games.sounds', 'off');
    expect(soundChoice()).toBe('off');
  });

  it('saves an answer either way and tells the page', () => {
    let heard = 0;
    const stop = onSoundChoice(() => {
      heard += 1;
    });
    setSounds(false);
    expect(soundChoice()).toBe('off');
    expect(heard).toBe(1);
    stop();
    setSounds(false);
    expect(heard).toBe(1);
  });

  it('crackles the fire only while sounds are on, and sends nothing for silence', () => {
    const log: number[] = [];
    (window as unknown as { __fireLog: number[] }).__fireLog = log;
    // Never asked, so off: by the fire or not, nothing is sent and the player never loads.
    setFireLevel(0.8);
    expect(log).toEqual([]);
    stored.set('games.sounds', 'on');
    setFireLevel(0.8);
    setFireLevel(0.5);
    setFireLevel(0);
    // Already silent: nothing more to send.
    setFireLevel(0);
    expect(log).toEqual([0.8, 0.5, 0]);
    // Sounds turned off while it plays: the next level is silence.
    setFireLevel(0.6);
    stored.set('games.sounds', 'off');
    setFireLevel(0.6);
    expect(log.slice(-2)).toEqual([0.6, 0]);
  });

  it('reads as unasked, never broken, when storage is blocked', () => {
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('blocked');
        },
      },
    };
    expect(soundChoice()).toBeNull();
    expect(() => setSounds(false)).not.toThrow();
  });
});
