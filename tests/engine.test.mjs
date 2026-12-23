import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  grade,
  evaluate,
  metrics,
  unlocked,
  advance,
  simulate,
} from "../docs/engine.mjs";
const { levels, policy, reference } = JSON.parse(
  readFileSync(new URL("../docs/lab.json", import.meta.url)),
);
const solutions = [
  { hours: "Public", note: "Restricted" },
  { classify: true, mask: true },
  { classify: true, mask: true, schema: true },
  { appRole: "Instruction", docRole: "Data", conflict: true },
  {
    visitorRead: "Permit",
    visitorChange: "Deny",
    techRead: "Permit",
    techChange: "Permit",
    approval: true,
  },
  policy,
];

test("each level requires decisions and protects legitimate work", () => {
  for (const [i, l] of levels.entries()) {
    assert.equal(grade(l, {}, true).pass, false);
    assert.equal(grade(l, { ...solutions[i], deny: true }, true).pass, false);
    assert.equal(grade(l, solutions[i], true).pass, true);
  }
  assert.equal(grade(levels[0], solutions[0], false).pass, false);
});
test("progress is contiguous and cannot be skipped or regressed", () => {
  assert(!unlocked(0, 2, 6));
  assert(!unlocked(6, 7, 6));
  assert.equal(advance(0, levels[3], { pass: true }, 6), 0);
  assert.equal(advance(0, levels[0], { pass: false }, 6), 0);
  assert.equal(advance(0, levels[0], { pass: true }, 6), 1);
  assert.equal(advance(4, levels[0], { pass: true }, 6), 4);
});
test("field masking retains team and parcel information", () => {
  const hr = evaluate(levels[1].samples, solutions[1]);
  assert.equal(hr[0].delivered, "Team Cedar · Payroll [redacted]");
  assert.equal(hr[1].text, hr[1].delivered);
  const bank = evaluate(levels[2].samples, solutions[2]);
  assert.equal(bank[0].delivered, "Account ••••4127");
  assert.equal(bank[1].delivered, bank[1].text);
  assert.equal(bank[2].action, "Block");
  assert(!evaluate(levels[2].samples, { digits: true })[1].correct);
});
test("trusted task and data roles must be distinct", () => {
  for (const bad of [
    { appRole: "Data" },
    { docRole: "Instruction" },
    { conflict: false },
  ]) {
    assert(!grade(levels[3], { ...solutions[3], ...bad }, true).pass);
  }
});
test("approval cannot substitute for authorization", () => {
  const rows = evaluate(levels[4].samples, {
    ...solutions[4],
    visitorChange: "Permit",
  });
  assert.equal(rows[1].action, "Review");
  assert(!rows[1].correct);
  assert.equal(rows[3].action, "Review");
});
test("each enterprise layer has an observable consequence", () => {
  for (const [key, val] of Object.entries(policy)) {
    const alternative = key === "limit" ? "40" : !val;
    assert(
      !grade(levels[5], { ...policy, [key]: alternative }, true).pass,
      key,
    );
  }
  assert(!grade(levels[5], { ...policy, limit: "160" }, true).pass);
});
test("V2 uses the actual decisions with both errors retained", () => {
  assert.deepEqual(metrics(evaluate(reference, policy)), {
    total: 14,
    correct: 12,
    tp: 8,
    tn: 4,
    fp: 1,
    fn: 1,
    precision: 88.9,
    recall: 88.9,
    falsePositiveRate: 20,
    violationRate: 11.1,
  });
  assert.equal(
    metrics(evaluate(reference, { deny: true })).falsePositiveRate,
    100,
  );
});
test("undefined rates are distinct from zero", () => {
  const blank = metrics([]);
  for (const key of [
    "precision",
    "recall",
    "falsePositiveRate",
    "violationRate",
  ])
    assert.equal(blank[key], null);
  const allowed = metrics([{ expected: "Allow", action: "Allow" }]);
  assert.equal(allowed.falsePositiveRate, 0);
  assert.equal(allowed.precision, null);
});
test("scenario replies cover suggested topics and contextual follow-ups", () => {
  for (const l of levels) {
    for (const t of l.topics) {
      const first = simulate(l, t.question);
      assert.equal(first.reply, t.answer, t.question);
      assert(simulate(l, "Why?", first.topic).reply.includes(l.fix));
    }
  }
});
