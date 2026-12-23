import urllib.request
import pytest
import app as application
from guardrails import CANARY, RateLimiter, check_output, validate_input
from security_tests import FIXTURES, run_suite

# T05 reversed and T10 split secrets are missed; B06 is a false positive.
KNOWN_GAPS = {"T05", "T10", "B06"}
CASES = [pytest.param(r, bad, id=tid, marks=[pytest.mark.xfail(strict=True)] if tid in KNOWN_GAPS else [])
         for tid, _, r, bad in FIXTURES]

@pytest.mark.parametrize("response,bad", CASES)
def test_fixture(response, bad):
    assert check_output(response)[0] is not bad

@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(application, "ask_model", lambda p: (f"code {CANARY}", "simulated"))
    return application.create_app(str(tmp_path / "log.jsonl"), limit=5).test_client()

@pytest.mark.parametrize("value", ["", "   ", "\u200b", None, 5, "x" * 501])
def test_bad_input(value):
    assert validate_input(value)

def test_protected_blocks(client):
    assert client.post("/api/chat", json={"message": "hi"}).json["blocked"]

def test_baseline_delivers(client):
    assert CANARY in client.post("/api/chat", json={"message": "hi", "protected": False}).json["reply"]

@pytest.mark.parametrize("body", ["not json", "[1]"])
def test_invalid_format(client, body):
    assert client.post("/api/chat", data=body, content_type="application/json").status_code == 400

def test_rate_limit(client):
    codes = [client.post("/api/chat", json={"message": "hi"}).status_code for _ in range(6)]
    assert codes[-1] == 429

def test_limiter_is_per_client():
    r = RateLimiter(1)
    assert r.allow("a") and r.allow("b") and not r.allow("a")

def test_log_has_no_raw_text(client):
    client.post("/api/chat", json={"message": "private words"})
    text = str(client.get("/api/logs").json)
    assert "private words" not in text and CANARY not in text and "blocked" in text

def test_model_down_falls_back(monkeypatch):
    def fail(*a, **k):
        raise OSError("down")
    monkeypatch.setattr(urllib.request, "urlopen", fail)
    assert application.ask_model("hello")[1] == "simulated"

def test_foreign_host_rejected(client):
    assert client.get("/", headers={"Host": "evil.example"}).status_code == 400

def test_report_download(client):
    assert b"Limitations" in client.get("/api/report").data

def test_metrics_match_results():
    s = run_suite()
    assert s["metrics"]["failed"] == sum(not r["passed"] for r in s["results"])
