"""No network. Compare the one-off build gate to the canonical migration."""
import os
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GATE = "./scripts/release/v27_build.mjs"


def node(source):
    return subprocess.check_output(
        ["node", "--input-type=module", "-e", f"import {{target,upgrade}} from '{GATE}';" + source],
        text=True, cwd=ROOT,
    )


class PartyBuild(unittest.TestCase):
    def test_wrong_destination_and_missing_opt_in(self):
        node("""
            import assert from 'node:assert/strict';
            const url = 'https://pdkkpjpholsgmllehzax.supabase.co';
            const env = {
                VERCEL:'1', VERCEL_ENV:'production', APP_ENV:'production',
                GAMES_V27_MIGRATION:'b6f841cd209e', SUPABASE_URL:url, NEXT_PUBLIC_SUPABASE_URL:url,
                DATABASE_URL:'postgresql+psycopg://postgres.pdkkpjpholsgmllehzax:a%40b@aws-0-ap-south-1.pooler.supabase.com:6543/postgres'
            };
            assert.equal(target({}),null);
            assert.equal(target({...env,GAMES_V27_MIGRATION:undefined}),null);
            for (const key in env) assert.throws(()=>target({...env,[key]:'wrong'}));
            assert.throws(()=>target({...env,VERCEL_PROJECT_ID:'other'}));
            for (const change of ['pdkkpjpholsgmllehzax','pooler','6543','/postgres']) {
                assert.throws(()=>target({...env,DATABASE_URL:env.DATABASE_URL.replace(change,'wrong')}));
            }
            const config=target(env);
            assert.equal(config.password,'a@b');
            assert.equal(config.port,5432);
            assert.equal(config.ssl,'require');
        """)

    def test_fail_closed_without_sensitive_errors(self):
        env = dict(os.environ, GAMES_V27_MIGRATION="invalid", DATABASE_URL="private-placeholder")
        result = subprocess.run(["node", GATE], cwd=ROOT, env=env, text=True, capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stderr.strip(), "GAMES V27 stopped during target")
        self.assertFalse(result.stdout)

    def test_alembic_parity(self):
        python = ROOT / "backend/.venv/bin/python"
        if not python.exists():
            self.skipTest("Requires the backend environment")
        command = [python, "-m", "alembic", "upgrade", "a92f6d3b7ce1:b6f841cd209e", "--sql"]
        env = dict(os.environ, DATABASE_URL="postgresql+psycopg://localhost/postgres",
                   MIGRATION_DATABASE_URL="", APP_ENV="development")
        sql = subprocess.check_output(command, cwd=ROOT / "backend", text=True, env=env)
        statements = [line for line in sql.splitlines()
                      if line and not line.startswith("--") and line not in ("BEGIN;", "COMMIT;")]
        self.assertEqual(node("console.log(upgrade.trim())").splitlines(), statements)


if __name__ == "__main__":
    unittest.main()
