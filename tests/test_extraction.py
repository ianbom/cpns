import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "extraction"))
from normalize import revisions
from pdf import education, identifier, qty
from semantics import compensation, dates

fixture = json.loads((ROOT / "tests" / "fixtures" / "extraction.json").read_bytes())

class ExtractionTests(unittest.TestCase):
    def test_cross_page_programs(self):
        example = fixture["crossPageQualifications"]
        self.assertEqual([p["key"] for p in education("\n".join(example["parts"]))], example["keys"])

    def test_quota_markers(self):
        values = fixture["cells"]
        self.assertEqual(qty(values["dash"]), 0)
        self.assertEqual(qty(values["explicitZero"]), 0)
        self.assertIsNone(qty(values["empty"]))
        self.assertEqual(qty(values["groupedNumber"]), 4430)

    def test_source_only_compensation(self):
        result = compensation(fixture["linkOnlyCompensation"])
        self.assertEqual(result["url"], "https://sscasn.bkn.go.id/")
        self.assertIsNone(result["min"])
        self.assertIsNone(result["max"])

    def test_revision_requires_documented_predecessor(self):
        profiles = fixture["revisionProfiles"]
        self.assertEqual(revisions(profiles, profiles.keys()),
                         ({"revision": "source"}, {"source": "revision"}))
        with self.assertRaises(ValueError):
            revisions(profiles, ["revision"])

    def test_dates_cannot_be_invented(self):
        self.assertEqual(dates("27 November s.d. 21 Desember 2026"), ("2026-11-27", "2026-12-21"))
        self.assertEqual(dates("31 Februari 2027"), (None, None))
        self.assertEqual(dates("27 Desember 2026 s.d. 5 Januari 2027"), ("2026-12-27", "2027-01-05"))

    def test_stable_unique_ids(self):
        self.assertEqual(identifier("leaf", "p:15", "general"), identifier("leaf", "p:15", "general"))
        self.assertNotEqual(identifier("leaf", "p:15", "general"), identifier("leaf", "p:15", "disability"))

if __name__ == "__main__":
    unittest.main()
