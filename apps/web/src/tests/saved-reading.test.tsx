import { NextRequest } from 'next/server';
import { expect, it, vi } from 'vitest';
import { GET as proxyGet } from '@/app/api/backend/[...path]/route';
import { mapReading, mapSavedReading } from '@games/api-client/readings';
import { isBackendRoute } from '@/lib/backend-routes';
import { proxyFailure } from '@/lib/proxy-diagnostics';

const id = '00000000-0000-4000-8000-000000000001';
const saved = {
  match_id: id,
  room_id: id,
  created_at: 1,
  status: 'incomplete' as const,
  question: 'A private saved question',
  cards: [],
  reading: null,
  can_resume: false,
};

const generating: Parameters<typeof mapReading>[0] = {
  status: 'generating',
  question: 'A private saved question',
  message: 'Writing your reading…',
};
const wireProgress: NonNullable<Parameters<typeof mapReading>[0]['progress']> = {
  stage: 'retrying',
  provider: 'Groq',
  attempt: 2,
  max_attempts: 3,
  started_at: 1000,
  updated_at: 1020,
  estimated_percent: 48,
  estimated_seconds_remaining: 12,
};

it('keeps legacy readings usable when progress is omitted or null', () => {
  const legacy = { ...generating, reading_style: 'classic' };
  expect(mapReading(generating)).toEqual(legacy);
  expect(mapReading({ ...generating, progress: null })).toEqual(legacy);
});

it('maps authoritative progress while preserving the reading response', () => {
  expect(mapReading({ ...generating, reading_style: 'fun', progress: wireProgress })).toEqual({
    ...generating,
    reading_style: 'fun',
    progress: {
      stage: 'retrying',
      provider: 'Groq',
      attempt: 2,
      maxAttempts: 3,
      startedAt: 1000,
      updatedAt: 1020,
      estimatedPercent: 48,
      estimatedSecondsRemaining: 12,
    },
  });
});

it.each([
  { estimated_percent: 100 },
  { started_at: Number.NaN },
  { updated_at: Number.POSITIVE_INFINITY },
  { retry_detail: 'x'.repeat(161) },
  { retry_detail: '' },
])('rejects unsafe progress values before presentation: %j', (invalid) => {
  expect(() => mapReading({ ...generating, progress: { ...wireProgress, ...invalid } })).toThrow();
});

it('maps an incomplete saved spread without inventing a reading or enabling room access', () => {
  expect(mapSavedReading(saved)).toEqual({
    matchId: id,
    roomId: id,
    createdAt: 1,
    status: 'incomplete',
    question: saved.question,
    cards: [],
    reading: null,
    canResume: false,
    readingStyle: 'classic',
    originalReadingStyle: 'classic',
  });
  expect(mapSavedReading({ ...saved, reading_style: 'fun' }).originalReadingStyle).toBe('fun');
  expect(
    mapSavedReading({ ...saved, reading_style: 'fun', original_reading_style: 'classic' }),
  ).toMatchObject({
    readingStyle: 'fun',
    originalReadingStyle: 'classic',
  });
  expect(() => mapSavedReading({ ...saved, status: 'complete' })).toThrow('incomplete');
  expect(() => mapSavedReading({ ...saved, match_id: 'not-a-match' })).toThrow();
});

it('allows only the exact read-only archive route and redacts its identity from diagnostics', () => {
  const route = `v1/readings/${id}`;
  expect(isBackendRoute(route, 'GET')).toBe(true);
  for (const method of ['POST', 'PUT', 'DELETE']) expect(isBackendRoute(route, method)).toBe(false);
  for (const path of [
    'v1/readings',
    'v1/readings/not-a-match',
    `${route}/reading`,
    `${route}/extra`,
  ])
    expect(isBackendRoute(path, 'GET')).toBe(false);
  const diagnostic = proxyFailure(route, 'GET', 0, 404);
  expect(diagnostic.route).toBe('v1/readings/:match');
  expect(JSON.stringify(diagnostic)).not.toContain(id);
});

it('maps a bounded retry detail and preserves compatibility when absent or null', () => {
  const detail = 'Card 1 wording failed its question format. Retrying without that format.';
  const map = (retry_detail?: string | null) =>
    mapReading({ ...generating, progress: { ...wireProgress, retry_detail } });
  expect(map(detail).progress?.retryDetail).toBe(detail);
  expect(map(null).progress).not.toHaveProperty('retryDetail');
  expect(map().progress).not.toHaveProperty('retryDetail');
});

it('forwards only the selected style through the authenticated saved reading proxy', async () => {
  const path = ['v1', 'readings', id];
  const send = (query: string, headers?: HeadersInit) =>
    proxyGet(
      new NextRequest('https://example.test/api/backend/' + path.join('/') + query, { headers }),
      { params: Promise.resolve({ path }) },
    );
  vi.stubEnv('DEV_AUTH_ENABLED', 'false');
  const upstream = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({}));
  try {
    const headers = { authorization: 'Bearer test-session' };
    expect((await send('?style=fun')).status).toBe(401);
    for (const query of ['?style=other', '?style=fun&style=classic']) {
      expect((await send(query, headers)).status).toBe(422);
    }
    expect(upstream).not.toHaveBeenCalled();
    const response = await send('?style=fun&question=private', headers);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const [url, init] = upstream.mock.calls[0];
    expect(new URL(String(url)).search).toBe('?style=fun');
    expect(new Headers(init?.headers).get('authorization')).toBe(headers.authorization);
    await send('?question=private', headers);
    expect(new URL(String(upstream.mock.calls[1][0])).search).toBe('');
  } finally {
    upstream.mockRestore();
    vi.unstubAllEnvs();
  }
});
