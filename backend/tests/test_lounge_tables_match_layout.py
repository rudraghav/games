"""The server's lounge tables must be the web layout's tables, in the same order."""

import re
from pathlib import Path

from app.lounge.zones import ZONES

LAYOUT = Path(__file__).resolve().parents[2] / "apps/web/src/features/lounge/world/model/layout.ts"


def test_all_zones_share_the_web_table_layout():
    source = LAYOUT.read_text()
    spots = re.findall(r"spot\('(t\d+)',\s*-?[\d.]+,\s*-?[\d.]+,\s*(\d+)\)", source)
    assert spots, "no table spots found in the web layout"
    layout = [(spot, int(cushions)) for spot, cushions in spots]
    for zone in ZONES.values():
        assert [(table.id, table.cushions) for table in zone.tables] == layout, zone.id
