'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { Probe } = require('./probe_party.cjs');

async function fixture(rejection = 'denied') {
  const ids = [randomUUID(), randomUUID()];
  const room = randomUUID();
  const joined = new Set([ids[0]]);
  const stopped = [];
  let clients = 0;
  const probe = new Probe((url, key, options) => {
    assert.equal(url, 'https://pdkkpjpholsgmllehzax.supabase.co');
    assert.equal(options.auth.persistSession, false);
    assert.equal(options.auth.autoRefreshToken, false);
    const id = ids[clients++];
    const user = { id, is_anonymous: true };
    const auth = {
      signInAnonymously: async () => ({ data: { user, session: { user, access_token: 'fake' } } }),
      signOut: async ({ scope }) => { assert.equal(scope, 'local'); stopped.push(id); return {}; },
    };
    const realtime = { setAuth: async () => {}, isConnected: () => true, disconnect: async () => {} };
    return {
      auth, realtime,
      channel(topic, params) {
        assert.equal(params.config.private, true);
        return {
          on(kind, { event }, handler) {
            assert.equal(kind, 'broadcast');
            assert.equal(event, 'party_changed');
            this.notify = handler;
          },
          subscribe(listener) {
            this.status = listener;
            if ((topic === `party:${room}:garden:${id}` && joined.has(id)) || rejection === 'permit') {
              this.state = 'joined';
              listener('SUBSCRIBED');
            } else if (rejection === 'timed') listener('TIMED_OUT');
            else listener('CHANNEL_ERROR', new Error(rejection === 'denied'
              ? 'You do not have permissions to read from this Channel topic: ' + topic
              : 'socket closed: 1001'));
          },
        };
      },
      removeChannel: async (channel) => { channel.status('CLOSED'); return 'ok'; },
      removeAllChannels: async () => {},
    };
  });
  assert.deepEqual(await probe.command({ op: 'start', key: 'sb_publishable_fixture', room }),
    { ok: true, guest: ids[0], control: ids[1] });
  return { ids, joined, stopped, probe };
}

async function ready() {
  const state = await fixture();
  await state.probe.command({op: 'subscribe'});
  state.joined.add(state.ids[1]);
  await state.probe.command({op: 'control'});
  return state;
}

test('private grants, cumulative counts, revoked rejoin, and idempotent stop', async () => {
  const { ids, joined, stopped, probe } = await ready();
  probe.guest.channel.notify({ payload: {} });
  const one = { op: 'observe', guest: 1, control: 0, quiet: 1 };
  assert.deepEqual(await probe.command(one), { ok: true, guest: 1, control: 0 });
  probe.control.channel.notify({ payload: { id: randomUUID() } });
  assert.deepEqual(await probe.command({ ...one, control: 1 }), { ok: true, guest: 1, control: 1 });
  joined.delete(ids[0]);
  await probe.command({ op: 'revoked' });
  await probe.command({ op: 'stop' });
  await probe.close();
  assert.deepEqual(stopped, ids);
});

for (const [mode, expected] of [
  ['timed', 'subscribe_timeout'], ['socket', 'subscribe_error'], ['permit', 'unexpected_access'],
]) {
  test('rejects false denial or unauthorized subscription: ' + mode, async () => {
    const { probe } = await fixture(mode);
    await assert.rejects(probe.command({op: 'subscribe'}), { message: expected });
    await probe.close();
  });
}

for (const [makeFault, expected] of [
  [(channel) => channel.notify({ payload: { x: 1 } }), 'invalid_payload'],
  [(channel) => channel.notify({ payload: { id: 'invalid' } }), 'invalid_payload'],
  [(channel) => channel.status('CLOSED'), 'channel_lost'],
  [(channel) => channel.notify({ payload: {} }), 'count_mismatch'],
]) {
  test('invalidates a quiet observation on ' + expected, async () => {
    const { probe } = await ready();
    const observing = probe.command({op: 'observe', guest: 0, control: 0, quiet: 1});
    makeFault(probe.guest.channel);
    await assert.rejects(observing, { message: expected });
    await probe.close();
  });
}

test('the CLI reports only fixed protocol errors and stops cleanly', () => {
  const result = spawnSync(process.execPath, [require.resolve('./probe_party.cjs')], {
    input: 'invalid private input\n{"op":"stop"}\n', encoding: 'utf8', timeout: 5000,
  });
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, '{"ok":false,"reason":"protocol"}\n{"ok":true}\n');
});
