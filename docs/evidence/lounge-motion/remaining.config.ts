import base from '../../../playwright.config';

// GAMES_TEST_URL selects hosted suites. Only override Playwright's local origin.
const port = Number(process.env.LOCAL_GAME_TEST_PORT);
if (process.env.GAMES_TEST_URL || !Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('An isolated local port is required.');
}
const excluded = (process.env.LOCAL_GAME_EXCLUDE || '').split(',');
if (excluded.length !== 7 || excluded.some(name => !/^tests\/browser\/[a-z-]+\.spec\.ts$/.test(name))) {
  throw new Error('Expected the seven motion suite paths.');
}
export default {
  ...base,
  testDir: '../../../tests/browser',
  testIgnore: excluded.map(path => '**/' + path),
  use: { ...base.use, baseURL: 'http://127.0.0.1:' + port, trace: 'off', screenshot: 'off', video: 'off' },
};
