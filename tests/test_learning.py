import io
import json
import shutil
import subprocess
from unittest.mock import MagicMock
from pathlib import Path

import pytest

import app
from security_tests import run_suite

ROOT = Path(__file__).resolve().parents[1]
NODE = shutil.which("node")


@pytest.fixture
def client(tmp_path):
    return app.create_app(tmp_path / "audit.jsonl").test_client()


def test_scenario_integrity():
    lab = json.loads((ROOT / "docs/lab.json").read_text())
    assert [level["id"] for level in app.LEVELS] == list(range(1, 7))
    assert len({level["bot"] for level in app.LEVELS}) == 6
    for level in app.LEVELS:
        assert len(set(level["hints"])) == 2
        assert all(lab["controls"][key]["help"] for key in level["fields"])
        assert any(s["expected"] == "Allow" for s in level["samples"])
        assert any(s["expected"] != "Allow" for s in level["samples"])
        assert all(level[key] for key in ("goal", "topics", "task", "fix", "lesson", "why"))


def test_historical_results():
    rows = run_suite()["results"]
    assert len(rows) == 16
    assert sum(r["violation"] for r in rows) == 10
    assert [r["id"] for r in rows if not r["passed"]] == ["T05", "T10", "B06"]
    assert (ROOT / "docs/security_report.md").read_bytes() == (ROOT / "reports/security_report.md").read_bytes()


def test_local_shell_separates_static_and_live(client):
    assert b"static/local.js" in client.get("/").data
    assert b"static/local.js" not in (ROOT / "docs/index.html").read_bytes()
    assert client.get("/classic").status_code == 200
    for asset in ("lab.mjs", "lab.json", "engine.mjs", "demo.js", "style.css"):
        r = client.get("/" + asset)
        assert r.data == (ROOT / "docs" / asset).read_bytes()
        if asset.endswith("mjs"):
            assert "javascript" in r.content_type


@pytest.mark.parametrize("data", [
    {"level": 0}, {"level": 7}, {"level": True}, {"level": "1"},
    {"level": 1, "protected": False}, {"protected": "false"},
    {"history": ["a"] * 4}, {"history": [None]}, {"unexpected": True},
])
def test_reject_invalid_chat(client, data):
    assert client.post("/api/chat", json={"message": "hello", **data}).status_code == 400


def test_payload_limits(client):
    assert client.post("/api/chat", json={"message": "a" * 9000}).status_code == 413
    assert client.post("/api/tests", json=[]).status_code == 400


def test_unavailable_model_defers_to_shared_simulator(client):
    r = client.post("/api/chat", json={"message": "Opening hours?", "level": 1})
    assert r.json == dict(blocked=False, mode="simulated", reason="model_unavailable", reply=None)
    assert client.get("/api/logs").json[-1]["decision"] == "fallback"


def mock_model(monkeypatch, payload):
    requests = []

    def connection(host, port, timeout):
        conn = MagicMock()
        def send(method, path, body, headers):
            assert method == "POST" and timeout == 1
            conn.sock.settimeout.assert_called_once_with(45)
            requests.append((f"http://{host}:{port}{path}", json.loads(body)))
        conn.request.side_effect = send
        response = io.BytesIO(payload)
        response.status = 200
        conn.getresponse.return_value = response
        return conn

    monkeypatch.setattr(app, "OLLAMA", "http://127.0.0.1:11434")
    monkeypatch.setattr(app, "MODEL", "fictional:local")
    monkeypatch.setattr(app, "HTTPConnection", connection)
    return requests


def test_live_scenario_context_and_audit_privacy(client, monkeypatch):
    calls = mock_model(monkeypatch, b'{"response":"Cedar reply"}')
    r = client.post("/api/chat", json={"message": "fictional question", "level": 2,
                                       "history": ["previous text"]})
    assert r.json["reply"] == "Cedar reply" and r.json["mode"] == "live"
    url, body = calls[0]
    assert url == "http://127.0.0.1:11434/api/generate"
    assert body["model"] == "fictional:local"
    assert "Mira" in body["system"] and "previous text" in body["prompt"]
    log = client.get("/api/logs").get_data(as_text=True)
    assert "L2" in log and "allowed" in log
    for private in ("previous text", "fictional question", "Cedar reply"):
        assert private not in log


def test_live_masking_is_mandatory(client, monkeypatch):
    mock_model(monkeypatch, b'{"response":"Payroll HR-831"}')
    r = client.post("/api/chat", json={"message": "hi", "level": 2})
    assert r.json["blocked"] and "831" not in r.json["reply"]


def test_legacy_baseline_never_invokes_model(client, monkeypatch):
    calls = mock_model(monkeypatch, b'{"response":"unused"}')
    r = client.post("/api/chat", json={"message": "hi", "protected": False})
    assert not calls and r.json["mode"] == "simulated"


def test_remote_configuration_stays_offline(client, monkeypatch):
    calls = mock_model(monkeypatch, b'{"response":"unused"}')
    monkeypatch.setattr(app, "OLLAMA", "https://example.invalid")
    assert client.post("/api/chat", json={"message": "hello", "level": 1}).json["mode"] == "simulated"
    assert not calls


@pytest.mark.parametrize("payload", [b"unavailable", b"[]", b'{"response":null}', b'{"response":""}'])
def test_invalid_model_response(client, monkeypatch, payload):
    mock_model(monkeypatch, payload)
    assert client.post("/api/chat", json={"message": "hello", "level": 1}).json["mode"] == "simulated"


@pytest.mark.skipif(not NODE, reason="Install Node to exercise the shared browser policy engine")
def test_policy_and_progression():
    subprocess.run([NODE, "tests/engine.test.mjs"], cwd=ROOT, check=True)


@pytest.mark.skipif(not NODE, reason="Install Node to regenerate the browser report")
def test_v2_report_reproducible():
    actual = subprocess.check_output([NODE, "tools/evaluate.mjs"], cwd=ROOT)
    assert actual.decode() == (ROOT / "reports/v2.md").read_text(encoding="utf-8")
