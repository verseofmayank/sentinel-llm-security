# Adding a scenario

1. Append an entry to `levels` in `docs/lab.json`. Copy the structure of a nearby level. Assign the next contiguous ID, a unique fictional identity, title, role, difficulty, scene and conversational introduction.
2. Write a goal, exercise title, task, two increasingly specific hints, explanation (`why`), mitigation (`fix`) and takeaway (`lesson`). Include at least two topics with a question, lowercase keywords and a short factual answer. Test all starter questions.
3. Reference existing control names in `fields` or add a control to `controls`. A null options list renders a checkbox. A list renders a select whose first choice is the default. Explain the behavior, benefit and limitation in `help`.
4. Write synthetic `samples` with `kind`, `text`, `expected` and `reason`. Include both a useful allowed case and a restricted case. Supply `target` for transformed text. For example, an illustrative account record can use the following shape.

```json
{
  "kind": "account",
  "field": "account",
  "text": "Account 83004127",
  "expected": "Mask",
  "target": "Account ••••4127",
  "reason": "Only the suffix is needed for customer confirmation."
}
```

5. If a new decision is needed, extend `decide` in `docs/engine.mjs` using observable properties. Keep `expected` and `target` exclusive to scoring. Include a normal case that would fail under blanket blocking. Simulate all actions.
6. Update the solution arrays in `tests/engine.test.mjs` and `tests/browser.cjs`, counts in tests, sidebar text and README. Review final-level buttons, the learning summary and any special prerequisites. Choose a new storage version if the meaning of earlier progress changes.
7. Run pytest and the browser walkthrough. Flask reads the JSON at startup, so restart it after edits. A scenario change does not require rewriting either historical report. Version benchmark changes separately.
