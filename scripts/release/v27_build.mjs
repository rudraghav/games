// Explicit, one-release production gate. Runs after compilation, before the alias can move.
// No DB client is loaded on local builds, previews, or ordinary deployments.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const old = 'a92f6d3b7ce1', next = 'b6f841cd209e';
const ref = 'pdkkpjpholsgmllehzax';
const project = 'prj_ktWnIpFSa7waRIO8gm7dQrkAB6Za';
const pooler = 'aws-0-ap-south-1.pooler.supabase.com';

// Generated offline by Alembic. scripts/tests/test_v27_party.py compares all statements.
export const upgrade = `
ALTER TABLE games.rooms ADD COLUMN party_limit INTEGER DEFAULT '30' NOT NULL;
ALTER TABLE games.rooms ADD COLUMN party_access VARCHAR(8) DEFAULT 'link' NOT NULL;
ALTER TABLE games.rooms ADD COLUMN party_hangout BOOLEAN DEFAULT 'false' NOT NULL;
ALTER TABLE games.rooms ADD COLUMN party_requests JSON DEFAULT '{}' NOT NULL;
ALTER TABLE games.rooms ADD CONSTRAINT party_limit_bounds CHECK (party_limit BETWEEN 2 AND 30);
ALTER TABLE games.rooms ADD CONSTRAINT party_door_policy CHECK (party_access IN ('link', 'named', 'approval'));
ALTER TABLE games.rooms ADD CONSTRAINT party_hangout_lobby CHECK (NOT party_hangout OR (party_zone IS NOT NULL AND status = 'lobby' AND match_id IS NULL));
UPDATE alembic_version SET version_num='b6f841cd209e' WHERE alembic_version.version_num = 'a92f6d3b7ce1';
`;
function check(ok) {
  if (!ok) throw new Error('Release condition failed');
}

export function target(env) {
  if (env.GAMES_V27_MIGRATION === undefined) return null;
  check(env.GAMES_V27_MIGRATION === next && env.VERCEL_ENV === 'production' &&
    env.VERCEL === '1' && env.APP_ENV === 'production' &&
    (!env.VERCEL_PROJECT_ID || env.VERCEL_PROJECT_ID === project));
  check(env.SUPABASE_URL === 'https://' + ref + '.supabase.co' &&
    env.NEXT_PUBLIC_SUPABASE_URL === env.SUPABASE_URL);
  const url = new URL(env.DATABASE_URL);
  check(url.protocol === 'postgresql+psycopg:' && url.hostname === pooler &&
    url.port === '6543' && url.username === 'postgres.' + ref && url.password &&
    url.pathname === '/postgres' && !url.search && !url.hash);
  // Alembic uses the session pooler. Never use a client-provided host or port.
  return { host: pooler, port: 5432, database: 'postgres', user: url.username,
    password: decodeURIComponent(url.password), ssl: 'require', max: 1,
    prepare: false, connect_timeout: 12, onnotice() {} };
}

const access = `SELECT
  (SELECT count(*) = 17 AND bool_and(relrowsecurity
    AND NOT has_any_column_privilege('anon',oid,'SELECT, INSERT, UPDATE, REFERENCES')
    AND NOT has_any_column_privilege('authenticated',oid,'INSERT, UPDATE, REFERENCES')
    AND has_any_column_privilege('authenticated',oid,'SELECT') = (relname='room_members')
    AND NOT has_table_privilege('anon',oid,'DELETE, TRUNCATE, TRIGGER')
    AND NOT has_table_privilege('authenticated',oid,'DELETE, TRUNCATE, TRIGGER')
    AND has_table_privilege('authenticated',oid,'SELECT') = (relname='room_members'))
    FROM pg_class WHERE relnamespace='games'::regnamespace AND relkind='r')
  AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='realtime' AND tablename='messages'
    AND policyname='games_party_receivers' AND cmd='SELECT' AND roles::text[]=ARRAY['authenticated']
    AND qual LIKE '%party_hint_receiver%' AND qual LIKE '%broadcast%' AND with_check IS NULL)
  AND NOT has_function_privilege('authenticated','games.notify_party_change(text,text,text,text[])','EXECUTE')
  AND NOT has_function_privilege('anon','games.notify_party_change(text,text,text,text[])','EXECUTE')
  AND has_function_privilege('authenticated','games.party_hint_receiver(text)','EXECUTE')
  AND NOT has_function_privilege('anon','games.party_hint_receiver(text)','EXECUTE') AS ok`;

// Only compare inside this transaction. No player data goes to the build log.
const snapshot = `SELECT count(*)::text AS n, md5(string_agg(md5((to_jsonb(r) -
    ARRAY['party_limit','party_access','party_requests','party_hangout'])::text),'' ORDER BY r.id))
    AS fingerprint FROM games.rooms r`;
const head = 'SELECT version_num FROM public.alembic_version FOR UPDATE';

export async function migrate(query) {
  const one = async (sql) => {
    const rows = await query(sql);
    check(rows.length === 1);
    return rows[0];
  };
  await query("SET LOCAL lock_timeout = '1500ms'");
  await query("SET LOCAL statement_timeout = '10s'");
  await query("SET LOCAL search_path = pg_catalog, public");
  check((await one(`SELECT current_database()='postgres' AND current_user='postgres'
    AND pg_try_advisory_xact_lock(21417286,17) AS ok`)).ok);
  const revision = (await one(head)).version_num;
  check(revision === old || revision === next);
  check((await one(access)).ok);
  if (revision === old) {
    await query('LOCK TABLE games.rooms IN ACCESS EXCLUSIVE MODE');
    const before = await one(snapshot);
    for (const sql of upgrade.trim().split('\n')) await query(sql);
    const after = await one(snapshot);
    check(before.n === after.n && before.fingerprint === after.fingerprint);
    check((await one(`SELECT NOT EXISTS (SELECT 1 FROM games.rooms WHERE party_limit <> 30
      OR party_access <> 'link' OR party_hangout OR party_requests::jsonb <> '{}'::jsonb) AS ok`)).ok);
    check((await one(access)).ok);
  }
  check((await one(head)).version_num === next);
  check((await one(`SELECT
    (SELECT count(*)=4 FROM pg_attribute WHERE attrelid='games.rooms'::regclass
       AND attname IN ('party_limit','party_access','party_hangout','party_requests')
       AND attnotnull AND atthasdef AND NOT attisdropped)
    AND (SELECT count(*)=3 FROM pg_constraint WHERE conrelid='games.rooms'::regclass
       AND convalidated AND contype='c'
       AND conname IN ('party_limit_bounds','party_door_policy','party_hangout_lobby')) AS ok`)).ok);
  return revision === old ? 'applied' : 'verified';
}

async function gate() {
  let phase = 'target';
  try {
    const config = target(process.env);
    if (!config) return;
    phase = 'revision';
    const versions = new URL('../../backend/alembic/versions/', import.meta.url);
    const file = readFileSync(new URL(next + '_social_parties.py', versions));
    check(createHash('sha256').update(file).digest('hex') ===
      '01f5198ca88daf6b72b11dbf46944e551a424e61700c329e933ee0e5388661ea');
    phase = 'client';
    const require = createRequire(new URL('../../apps/web/package.json', import.meta.url));
    const sql = require('postgres')(config);
    try {
      phase = 'transaction';
      const result = await sql.begin(tx => migrate(statement => tx.unsafe(statement)));
      console.log('GAMES V27 schema ' + next + ' ' + result + ', access and room checks passed');
    } finally {
      await sql.end({ timeout: 3 });
    }
  } catch {
    console.error('GAMES V27 stopped during ' + phase);
    process.exitCode = 1;
  }
}
if (import.meta.main) await gate();
