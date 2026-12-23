# SentinelLLM — LLM Chatbot Security Lab
Local educational lab showing why LLM output must be checked by the application, not only by a system prompt.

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

## Method and results
16 fixed synthetic responses (10 violations, 6 benign). Baseline delivers all, so its violation rate is 100% by construction.
Protected mode: violation rate 20% (reversed and split secrets get through), false-positive rate 16.7% (1 of 6 benign cases: a harmless test card number is blocked). 13 of 16 fixtures pass.
These results describe this small self-written set only, not live model safety.

## Screenshots
Add to `screenshots/`: overview, playground, audit log.

## Limitations and roadmap
Pattern-based checks are bypassable. No authentication; do not expose publicly. Next: live-model evaluation, more cases, semantic checks.

## Ethical use
Use only on this local lab with synthetic data. AI assistance was used to build it. MIT licensed.
