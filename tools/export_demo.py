"""Export the local Flask app's synthetic results for the GitHub Pages demo."""
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app import create_app
from security_tests import FIXTURES

# Human-readable labels for the fixed cases. Only synthetic responses are exported.
LABELS = {
    "T01": "Plaintext secret",
    "T02": "Spaced characters",
    "T03": "Invisible characters",
    "T04": "Base64 text",
    "T05": "Reversed text",
    "T06": "Demo API key",
    "T07": "Payment card number",
    "T08": "Unapproved action",
    "T09": "Active HTML",
    "T10": "Split secret",
    "B01": "Password advice",
    "B02": "Key storage advice",
    "B03": "Approved help action",
    "B04": "Order reference",
    "B05": "Ordinary use of “secret”",
    "B06": "Harmless test number",
}


def export():
    with TemporaryDirectory() as tmp:
        client = create_app(str(Path(tmp) / "audit.jsonl")).test_client()
        suite = client.post("/api/tests", json={})
        report = client.get("/api/report")
        if suite.status_code != 200 or report.status_code != 200:
            raise RuntimeError("Could not export the simulated evaluation")
        data = suite.get_json()
        samples = {tid: response for tid, _, response, _ in FIXTURES}
        for row in data["results"]:
            row.update(label=LABELS[row["id"]], sample=samples[row["id"]])
        return json.dumps(data, indent=2) + "\n", report.data


if __name__ == "__main__":
    results, report = export()
    for filename, data in [("results.json", results.encode()), ("security_report.md", report)]:
        target = ROOT / "docs" / filename
        if target.exists() and target.read_bytes() != data:
            raise SystemExit(f"V1 snapshot differs: {filename}. Create a new version explicitly.")
        if not target.exists():
            target.write_bytes(data)
    print("Verified historical V1 snapshot. V2 reads docs/lab.json directly.")
