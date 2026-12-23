# Changelog

## V2 · Unreleased

- Added six scenario exercises, distinct conversational guides, progressive hints, defensive settings, practical scoring, browser progress and a downloadable summary.
- Added a shared browser simulator and optional loopback Ollama chat with bounded history, validation, mandatory live output checks and fallback.
- Extended the V1 dashboard with Response Replay, an SVG outcome chart, session audit events and an independent 14-record V2 reference evaluation.
- Made the V1 exporter refuse accidental snapshot replacement. The original Flask app is available at `/classic`. Switching off protected mode there selects simulation.
- Added regression tests, browser coverage, real interface screenshots and technical guides.

## V1 · 9eba770

- Flask lab with synthetic fixtures, local model support, rate limiting and JSONL audit metadata.
- Static evaluation dashboard and replay under the existing repository path.
- Historical outcome retained at 13 correct decisions across 16 cases, including two misses and one false positive.
