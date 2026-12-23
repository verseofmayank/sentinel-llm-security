# Technical architecture

## Runtime boundaries

`docs/index.html` is the shared shell. All public assets use relative URLs so the site works from a repository subpath. The Pages build has no local connector. Flask serves the same shell at `/` with `static/local.js` inserted at a fixed marker. That small adapter handles the API calls. The original template and scripts remain available at `/classic`.

| Component | Responsibility |
| --- | --- |
| `docs/lab.json` | Scenario content, control definitions, practice records, V2 reference cases and configuration |
| `docs/lab.mjs` | Navigation, active level, messages, scoring feedback, downloads and storage |
| `docs/engine.mjs` | Topic selection, simulated conversation, policy decisions, exact grading, progression and metrics |
| `docs/demo.js` | Historical charts, filters, Response Replay and the session log |
| `app.py` | Request validation, local inference, output enforcement, API responses and audit metadata |
| `guardrails.py`, `security_tests.py` | Original Python checks, rate limiter and frozen V1 evaluation |
| `tools/export_demo.py`, `tools/evaluate.mjs` | V1 snapshot verification and independent V2 report generation |

## Conversation flow

1. The browser normalizes text and checks length. It renders user and assistant messages through text nodes. Simulation chooses a topic by keyword overlap, retains the last topic for follow-ups and directs unknown requests toward supported questions.
2. In local AI mode the adapter sends the numeric level, current message and at most three earlier questions. Flask limits the JSON body to 8 KiB and requests to 20 chats per client per minute by default. Each question must contain 1–500 characters. Only the server constructs the scenario instructions.
3. The HTTP client accepts loopback hosts only and follows no redirects. A one-second connect limit handles missing endpoints. The socket read timeout is 45 seconds. Inference requests cap generation at 56 tokens. The browser aborts an outstanding request after 50 seconds or on a scenario reset.
4. Flask applies V1 output checks and additional synthetic-field checks before returning live text. A failed policy check withholds the draft. Model failure returns a simulation signal so the shared browser engine can answer. The original unprotected baseline uses fictional simulation only.
5. No model response calls a tool, runs code, changes permissions or grants level completion.

## State and evidence

The localStorage key `sentinelllm:course:v2` holds a contiguous completion count, selected level, known policy values and chat participation flags. Restoration validates the selected level and field values. Restart clears one attempt while preserving earned progress. Reset asks before clearing course state. If storage is unavailable the tab continues in memory.

Browser events are limited to the latest 100. Level 06 can additionally record each decision. The local JSONL file records timestamps, case identifiers, activity, decision, reason and mode. It excludes prompts, generated answers and question history. The file has no built-in rotation.

V1 is anchored to commit `9eba770`, `docs/results.json` and the identical reports in `docs/` and `reports/` named `security_report.md`. The V2 CLI imports the browser engine. The policy reads record features without consulting expected actions. Grading separately compares action and retained text. Binary metrics group every intervention together, so review per-case output before drawing conclusions.

## Publication

Run the checks in the README and inspect the static preview. For an approved release, commit the reviewed files, push to the configured main branch and verify the existing Pages source is `main` → `/docs`. Keep the other repositories, root site and custom domain settings unchanged. Confirm the project URL loads Level 01, supports a refresh and downloads the benchmark. Never publish the Flask server or local logs.
