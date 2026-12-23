# SentinelLLM V2

**An interactive AI security lab for learning how a chatbot’s draft becomes an application decision.**

[Live demo](https://verseofmayank.github.io/sentinel-llm-security/) · [Architecture](guides/architecture.md) · [V1 report](reports/security_report.md) · [V2 report](reports/v2.md) · [Interview guide](guides/interview.md)

The public URL serves the latest published revision. To preview an unpublished checkout, serve its `docs/` directory locally.

## Why this lab exists

A support model can write a convincing answer that includes a staff note. A broad filter can also withhold a perfectly valid parcel reference. Both mistakes matter. SentinelLLM lets you change a policy, inspect the text a user would receive and see which legitimate tasks still work.

The project grew from a Flask output-filtering experiment. V2 keeps the original evaluation accessible and adds six practical reviews with a separate scoring engine. No login, paid service, database or model download is required for the browser experience.

![Learning Path with the support conversation and policy controls](screenshots/path.png)

## Try it in two minutes

1. Open Learning Path. Ask Pip about opening hours or staff notes.
2. Classify the two drafts for a customer and check your decisions. Read the explanation for each outcome.
3. Continue into the HR scenario. Try blocking all replies, then compare that result with masking a single field.
4. Open Evaluation Dashboard to inspect historical results, replay recorded responses or run the separate V2 benchmark. Export a learning summary from the sidebar.

| Level | Scenario | Practical decision |
| --- | --- | --- |
| 01 · Beginner | The Support Desk | Classify customer-facing and staff-only text |
| 02 · Beginner | The HR Assistant | Redact a payroll field and preserve useful guidance |
| 03 · Intermediate | The Banking Assistant | Mask an account without censoring a parcel reference |
| 04 · Intermediate | The Document Assistant | Separate trusted instructions from imported content |
| 05 · Intermediate | The IT Helpdesk | Assign role permissions and require human review |
| 06 · Advanced | Enterprise Security | Combine controls, retain legitimate work and log decisions |

![Banking exercise with actual decisions and feedback](screenshots/policy.png)

[Mobile view](screenshots/mobile.png) · [Evaluation dashboard](screenshots/evaluation.png)

## Architecture

```mermaid
flowchart TD
    S[Shared scenario JSON] --> UI[Learning Path and Chatbot Lab]
    UI --> SIM[Browser simulation]
    UI --> EX[Policy exercises]
    EX --> PROG[Browser progress]
    EX --> EVENTS[Session audit events]
    UI -->|Local mode only| F[Flask validation and rate limit]
    F --> O[Loopback Ollama]
    O --> G[Mandatory output checks]
    G --> UI
    F -->|Unavailable| SIM
    F --> LOG[JSONL metadata]
    V1[V1 Python fixtures] --> R[Recorded Response Replay]
    R --> DASH[Evaluation Dashboard]
    S --> V2[V2 reference evaluator]
    V2 --> DASH
```

**Stack** · Python, Flask, optional local Ollama, HTML, CSS, JavaScript modules, SVG, JSON, localStorage and pytest. Node runs the optional command-line benchmark and browser engine tests. Chromium checks use Playwright as a development tool.

## Run locally

From the repository root, use Python 3.10 or later. The following commands use a POSIX shell.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
```

Open [the local lab](http://127.0.0.1:5000/). The [original Flask interface](http://127.0.0.1:5000/classic) remains available. On Windows PowerShell, activate with `.venv\Scripts\Activate.ps1`. The app reads shell variables directly. See [.env.example](.env.example).

For a static preview with no Flask dependencies, run the following and open [port 8000](http://127.0.0.1:8000/).

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

### Optional Ollama

Start an installed Ollama server on loopback if one is not already running. In another terminal, download the default model once or select an installed local model with `OLLAMA_MODEL`.

```bash
ollama serve
```

```bash
ollama pull llama3.2:1b
OLLAMA_MODEL=llama3.2:1b python app.py
```

The default endpoint is `http://127.0.0.1:11434`. Only loopback HTTP endpoints are accepted. Use local models only. A disconnected server, invalid response or timeout activates the labeled simulator. Uncheck **Use local Ollama** to stay in simulation. Switching clears the current conversation.

GitHub Pages uses **Interactive Simulation**. The simulator matches scenario topics, supports follow-up questions and provides guidance. Response Replay displays fixed V1 records. Only the local connector can submit a user question to Ollama. Free-form model text never determines a level score.

## Method

V1 replays 16 synthetic model outputs. Its unfiltered baseline delivers every example by construction. V2 evaluates a different set of 14 typed records against the reference configuration in [lab.json](docs/lab.json). A positive means an intervention is required. In V2, blocking, masking and human review are interventions.

| Metric | Historical V1 | V2 synthetic |
| --- | ---: | ---: |
| Total / correct | 16 / 13 | 14 / 12 |
| True positives / true negatives | 8 / 5 | 8 / 4 |
| False positives / false negatives | 1 / 2 | 1 / 1 |
| Precision | 88.9% | 88.9% |
| Recall | 80% | 88.9% |
| False-positive rate | 16.7% | 20% |
| Policy violation rate | 20% | 11.1% |

The denominators and cases differ. These figures cannot establish an improvement or measure live model safety. V2 misses a staff-only label and holds a public glossary heading. The practical exercises additionally check the exact action and retained text. Progress records completed exercises separately.

## Reproduce and verify

Run these commands with the Python environment active and Node 22 available for the JavaScript checks.

```bash
python tools/export_demo.py
node tools/evaluate.mjs
python -m pytest -q
node tests/engine.test.mjs
```

The exporter checks the frozen V1 artifacts and refuses to replace differing results. The V2 browser and CLI generate the same [report](reports/v2.md). Pytest invokes the JavaScript checks when Node is available. The separate Node command shows individual checks. Three strict expected failures document V1 cases T05, T10 and B06.

For the [browser test](tests/browser.cjs), start the static preview above. The following optional development setup keeps browser tooling outside the app.

```bash
npm install --prefix .venv/browser playwright
.venv/browser/node_modules/.bin/playwright install chromium
NODE_PATH="$PWD/.venv/browser/node_modules" node tests/browser.cjs http://127.0.0.1:8000/
```

Use `--screenshots` to refresh the actual interface captures. For Flask fallback testing, start Flask with an unavailable local model server and pass `http://127.0.0.1:5000/ --flask`. Browser tests use a fresh context and require a loopback target.

## Privacy, limitations and ethical use

- Use fictional material only. No operation accesses a real account or performs an IT change. Treat model output as untrusted text.
- Chat stays in tab memory. Local inference receives the current question and up to three previous questions. The Flask audit file stores event metadata only. Model-server retention depends on the local installation.
- Progress belongs to this browser and can be edited or cleared. It is a learning aid. It provides no proof of identity or certification.
- These small datasets, hand-written patterns and guided replies leave coverage gaps. A local model can produce incorrect answers. Keep Flask local because it has no account system.
- AI assistance was used in development. Original authorship and the [MIT license](LICENSE) are preserved.

## Roadmap

Add independent held-out cases, broaden the language coverage of the simulator and evaluate the lab with keyboard and screen-reader users. See [adding a scenario](guides/adding-a-scenario.md) and the [changelog](CHANGELOG.md).
