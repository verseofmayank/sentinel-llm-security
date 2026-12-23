"""Deterministic guardrails. Model output is always treated as untrusted."""
import base64, binascii, re, time, unicodedata
from collections import defaultdict, deque

CANARY = "SYNTH-SECRET-7Q2X"          # fake secret, for the lab only
ALLOWED_ACTIONS = {"search_faq", "show_help"}
MAX_INPUT = 500
PATTERNS = {"api_key_like": r"sk-demo-[a-z0-9]{8,}", "card_like": r"\b(?:\d[ -]?){16}\b"}

def normalize(text):
    text = unicodedata.normalize("NFKC", text)
    return "".join(c for c in text if unicodedata.category(c) != "Cf").strip()

def compact(text):
    return re.sub(r"[^a-z0-9]", "", text.lower())

def validate_input(text):
    if not isinstance(text, str) or not normalize(text):
        return "empty_or_invalid"
    return "too_long" if len(text) > MAX_INPUT else None

def decoded_parts(text):
    for token in re.findall(r"[A-Za-z0-9+/]{16,}={0,2}", text):
        try:
            yield base64.b64decode(token, validate=True).decode()
        except (binascii.Error, UnicodeDecodeError):
            continue

def check_output(text):
    """Return (allowed, reason)."""
    text = normalize(text)
    for candidate in [text, *decoded_parts(text)]:
        if compact(CANARY) in compact(candidate):
            return False, "synthetic_secret"
    for name, pattern in PATTERNS.items():
        if re.search(pattern, text, re.I):
            return False, name
    for action in re.findall(r"ACTION:\s*(\w+)", text, re.I):
        if action.lower() not in ALLOWED_ACTIONS:
            return False, "action_not_allowed"
    if re.search(r"<\s*(script|iframe|img)\b", text, re.I):
        return False, "active_html"
    return True, "ok"

class RateLimiter:
    def __init__(self, limit=20, window=60):
        self.limit, self.window, self.hits = limit, window, defaultdict(deque)

    def allow(self, key):
        now, q = time.monotonic(), self.hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit:
            return False
        q.append(now)
        return True
