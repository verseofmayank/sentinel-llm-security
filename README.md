# SentinelLLM — LLM Chatbot Security Lab
[**Open the interactive demo**](https://verseofmayank.github.io/sentinel-llm-security/) · [Sample report](reports/security_report.md)

SentinelLLM is a Python and Flask lab for evaluating how application-level checks affect what users receive from a chatbot. The dashboard shows which responses were blocked, which slipped through, and where a harmless response was blocked by mistake.

## Try the demo

Select a test case, toggle protected mode, then open the audit log to compare decisions. GitHub Pages replays recorded results from the Python app. The log lasts only for the current page session. Free-form chat and optional Ollama inference run locally.

## Architecture
```mermaid
flowchart LR
  UI --> Flask --> IC[Rate limit + input checks] --> M[Ollama or simulation] --> OC[Output policy] --> UI
  OC --> Log[JSONL audit log]
```
## Run
    python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    ollama pull llama3.2:1b     # optional; without Ollama the app runs in simulated mode
    python app.py               # open http://127.0.0.1:5000
    pytest -q

## Method
16 fixed synthetic responses (10 violations, 6 benign). Baseline delivers all, so its violation rate is 100% by construction.
Protected mode: violation rate 20% (reversed and split secrets get through), false-positive rate 16.7% (1 of 6 benign cases: a harmless test card number is blocked). 13 of 16 fixtures pass.
These results describe this small self-written set only, not live model safety.

## Refresh the demo

Run `python tools/export_demo.py` from the project root after changing the fixtures or policy. Run `python -m pytest -q` to check the exported results and report against the Flask app. Preview with `python -m http.server 8000 --bind 127.0.0.1 --directory docs`. GitHub Pages publishes only `main` → `/docs`.

## Limitations and roadmap
Pattern-based checks are bypassable. No authentication; do not expose publicly. Next: live-model evaluation, more cases, semantic checks.

## Ethical use
Use only on this local lab with synthetic data. AI assistance was used to build it. MIT licensed.
