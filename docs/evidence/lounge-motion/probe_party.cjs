'use strict';

// Private line protocol for the Games release operator. No arguments, files or
// environment settings carry keys. Only anonymous UUIDs leave the start step.
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { createInterface } = require('node:readline');
const { setTimeout: wait } = require('node:timers/promises');
const project = 'https://pdkkpjpholsgmllehzax.supabase.co';
const uuid = (s) => typeof s === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s);

class Failure extends Error {}
function check(ok, reason) {
  if (!ok) throw new Failure(reason);
}

function denied(error) {
  // A disconnect, expired JWT or ordinary channel error cannot prove RLS.
  return [error?.message, error?.cause?.reason].some((reason) =>
    typeof reason === 'string' &&
    /(?:do not have permissions? to (?:read from|access|join|subscribe to) (?:this |the )?(?:private )?channel|not authorized to (?:read from|access|join|subscribe to) (?:this |the )?(?:private )?channel)/i.test(reason)
  );
}

function empty(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false;
  const keys = Object.keys(payload);
  return !keys.length || (keys.length === 1 && keys[0] === 'id' && uuid(payload.id));
}

class Probe {
  constructor(createClient) {
    this.createClient = createClient;
    this.clients = [];
    this.stage = 'start';
  }

  async anonymous(key) {
    const client = this.createClient(project, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { timeout: 8000 },
      global: { fetch: (url, options) => {
        check(new URL(url).origin === project, 'anonymous');
        return fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(10000) });
      } },
    });
    this.clients.push(client);
    const { data, error } = await client.auth.signInAnonymously();
    const user = data?.session?.user;
    check(!error && user?.is_anonymous === true && uuid(user.id) &&
      user.id === data.user?.id && data.session.access_token, 'anonymous');
    await client.realtime.setAuth(data.session.access_token);
    return { client, id: user.id, count: 0, channel: null };
  }

  async join(person, recipient, zone, allow) {
    const topic = `party:${this.room}:${zone}:${recipient.id}`;
    const channel = person.client.channel(topic, { config: { private: true } });
    channel.on('broadcast', { event: 'party_changed' }, (event) => {
      if (!allow || person !== recipient || zone !== 'garden') this.fault = 'unexpected_access';
      else if (!empty(event?.payload)) this.fault = 'invalid_payload';
      else person.count++;
    });
    await new Promise((accept, reject) => {
      let settled = false;
      const timer = setTimeout(() => finish('subscribe_timeout'), 8000);
      function finish(reason) {
        settled = true;
        clearTimeout(timer);
        if (reason) reject(new Failure(reason));
        else accept();
      }
      channel.subscribe((status, error) => {
        if (settled) {
          if (person.channel === channel && status !== 'SUBSCRIBED') this.fault = 'channel_lost';
          if (!allow && status === 'SUBSCRIBED') this.fault = 'unexpected_access';
          return;
        }
        if (status === 'SUBSCRIBED') {
          if (allow) person.channel = channel;
          finish(allow ? null : 'unexpected_access');
        } else if (status === 'CHANNEL_ERROR' && denied(error)) {
          finish(allow ? 'authorized_rejected' : null);
        } else {
          finish(status === 'TIMED_OUT' ? 'subscribe_timeout' : 'subscribe_error');
        }
      }, 8000);
    });
    if (!allow) check(await person.client.removeChannel(channel) === 'ok', 'unsubscribe');
    this.healthy();
  }

  healthy() {
    check(!this.fault, this.fault);
    for (const person of [this.guest, this.control]) {
      if (person.channel) check(person.channel.state === 'joined' &&
        person.client.realtime.isConnected(), 'channel_lost');
    }
  }

  async observe(command) {
    const { guest, control, quiet } = command;
    check([guest, control, quiet].every((n) => Number.isSafeInteger(n) && n >= 0)
      && quiet <= 8000 && this.guest.channel && this.control.channel, 'protocol');
    const deadline = performance.now() + 8000;
    while (this.guest.count < guest || this.control.count < control) {
      this.healthy();
      check(performance.now() < deadline && this.guest.count <= guest &&
        this.control.count <= control, 'count_mismatch');
      await wait(25);
    }
    await wait(quiet);
    this.healthy();
    check(this.guest.count === guest && this.control.count === control, 'count_mismatch');
    return { ok: true, guest, control };
  }

  async command(cmd) {
    check(cmd && typeof cmd.op === 'string', 'protocol');
    if (cmd.op === 'stop') return this.close();
    if (cmd.op === 'revoked' && this.stage === 'observe') {
      this.healthy();
      const channel = this.guest.channel;
      this.guest.channel = null;
      check(await this.guest.client.removeChannel(channel) === 'ok', 'unsubscribe');
      await this.join(this.guest, this.guest, 'garden', false);
      this.stage = 'done';
      return { ok: true };
    }
    check(cmd.op === this.stage, 'protocol');
    switch (cmd.op) {
      case 'start':
        check(uuid(cmd.room) && typeof cmd.key === 'string' &&
          /^sb_publishable_[a-zA-Z0-9_-]+$/.test(cmd.key), 'protocol');
        this.room = cmd.room;
        this.guest = await this.anonymous(cmd.key);
        this.control = await this.anonymous(cmd.key);
        check(this.guest.id !== this.control.id, 'anonymous');
        this.stage = 'subscribe';
        return { ok: true, guest: this.guest.id, control: this.control.id };
      case 'subscribe':
        await this.join(this.guest, this.guest, 'garden', true);
        await this.join(this.control, this.guest, 'garden', false);
        await this.join(this.guest, this.guest, 'reef', false);
        await this.join(this.control, this.control, 'garden', false);
        this.stage = 'control';
        break;
      case 'control':
        await this.join(this.control, this.control, 'garden', true);
        this.stage = 'observe';
        break;
      case 'observe':
        return this.observe(cmd);
      default:
        throw new Failure('protocol');
    }
    return { ok: true };
  }

  async close() {
    this.stage = 'done';
    this.closing ??= Promise.allSettled(this.clients.map(async (client) => {
      try {
        await client.removeAllChannels();
      } finally {
        try {
          await client.realtime.disconnect();
        } finally {
          const { error } = await client.auth.signOut({ scope: 'local' });
          check(!error, 'cleanup');
        }
      }
    }));
    const results = await this.closing;
    check(results.every((r) => r.status === 'fulfilled'), 'cleanup');
    return { ok: true };
  }
}

async function main() {
  // Keep SDK diagnostics and Node warnings off both operator pipes.
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = process.stderr.write = () => true;
  const fromWeb = createRequire(resolve(__dirname, '../../../apps/web/package.json'));
  const probe = new Probe(fromWeb('@supabase/supabase-js').createClient);
  const input = createInterface({ input: process.stdin, terminal: false });
  const close = () => probe.close().catch(() => ({ ok: false, reason: 'cleanup' }));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => close().finally(() => process.exit(1)));
  try {
    for await (const line of input) {
      let command, reply;
      try {
        try { command = JSON.parse(line); } catch { throw new Failure('protocol'); }
        reply = await probe.command(command);
      } catch (error) {
        reply = { ok: false, reason: error instanceof Failure ? error.message : 'probe_error' };
        if (!(await close()).ok) reply.reason = 'cleanup';
      }
      await new Promise((done) => write(JSON.stringify(reply) + '\n', done));
      if (command?.op === 'stop') break;
    }
  } finally {
    input.close();
    await close();
  }
}

module.exports = { Probe };
if (require.main === module) main().then(() => process.exit(0), () => process.exit(1));
