from pathlib import Path

from tools.export_demo import export


def test_pages_matches_flask():
    docs = Path(__file__).resolve().parents[1] / "docs"
    results, report = export()
    assert (docs / "results.json").read_text(encoding="utf-8") == results
    assert (docs / "security_report.md").read_bytes() == report
