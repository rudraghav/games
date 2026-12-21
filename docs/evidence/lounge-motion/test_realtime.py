"""Offline verification of the production operator with synthetic records only."""
import io
import sys
import tempfile
import time
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session

sys.path.insert(0, str(Path(__file__).resolve().parent))
import verify_realtime as probe
from app.models import Base, LoungeBlock, Member, PartyPresence, Profile, Room


class GuardTests(unittest.TestCase):
    def test_exact_upgrade_and_sql(self):
        out = io.StringIO()
        context = probe.MigrationContext.configure(dialect_name="postgresql", opts={
            "version_table_schema": "public", "fn": probe.steps, "as_sql": True,
            "starting_rev": probe.PREVIOUS, "output_buffer": out,
        })
        with probe.Operations.context(context):
            context.run_migrations()
        sql = out.getvalue()
        self.assertEqual(sql.count("CREATE FUNCTION games."), 2)
        self.assertEqual(sql.count("CREATE POLICY games_party_receivers"), 1)
        self.assertIn("UPDATE public.alembic_version", sql)
        self.assertNotIn("DROP ", sql)
        self.assertNotIn("FOR INSERT", sql)
        with self.assertRaises(probe.Stop):
            probe.steps(("other",), None)
        with patch.object(probe, "EXPECTED", "stale"), self.assertRaises(probe.Stop):
            probe.revision()

    def test_offline_check_never_opens_cloud(self):
        with patch.object(probe, "target") as target, patch.object(probe, "gates"), redirect_stdout(io.StringIO()):
            probe.main(None, False)
        target.assert_not_called()

    def test_migration_needs_successful_local_checks(self):
        with (patch.object(probe, "gates"), patch.object(probe, "target", return_value=(None, self.engine)),
              patch.object(probe, "local", side_effect=probe.Stop("failure")),
              patch.object(probe, "install") as install, redirect_stdout(io.StringIO()), self.assertRaises(probe.Stop)):
            probe.main(None, True)
        install.assert_not_called()

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.enterContext(patch.object(probe, "RECOVERY", Path(tmp.name) / "private.json"))
        self.engine = create_engine("sqlite://", execution_options={"schema_translate_map": {"games": None}})
        self.addCleanup(self.engine.dispose)

        @event.listens_for(self.engine, "connect")
        def sqlite_functions(conn, _):
            conn.execute("PRAGMA foreign_keys=ON")
            conn.create_function("char_length", 1, len)

        Base.metadata.create_all(self.engine)
        self.f = probe.Fixture(*(str(uuid4()) for _ in range(4)), "qa-" + "1" * 24)
        self.other = str(uuid4())
        with Session(self.engine) as db, db.begin():
            db.add(Profile(id=self.other, name="Untouched", avatar=2))

    def test_membership_block_removal_and_cleanup(self):
        with Session(self.engine) as db, db.begin():
            self.f.seed(db)
            db.add(Member(room_id=self.f.room, user_id=self.f.control))
        for step in range(1, 5):
            with Session(self.engine) as db, db.begin():
                with patch.object(probe, "db_time", return_value=time.time()):
                    self.f.pulse(db, step)
                self.assertEqual(db.get(Member, (self.f.room, self.f.guest)).active, step != 4)
                self.assertEqual(bool(db.get(LoungeBlock, (self.f.guest, self.f.host))), step == 3)
        with Session(self.engine) as db, db.begin():
            self.f.cleanup(db)
            self.f.cleanup(db)
            self.assertEqual(db.scalars(select(Profile.id)).all(), [self.other])
            for model in (Room, Member, PartyPresence, LoungeBlock):
                self.assertIsNone(db.scalar(select(model)))

    def test_cleanup_refuses_incorrect_marker_or_participants(self):
        with Session(self.engine) as db, db.begin():
            self.f.seed(db)
        with Session(self.engine) as db, db.begin():
            db.get(Room, self.f.room).name = "Changed"
            db.flush()
            with self.assertRaises(probe.Stop):
                self.f.cleanup(db)
            self.assertIsNotNone(db.get(Profile, self.f.guest))
            self.assertIsNotNone(db.get(Profile, self.other))


if __name__ == "__main__":
    unittest.main()
