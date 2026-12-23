// Pure functions shared by the browser, command-line report and regression tests.
export function decide(record, p) {
  const { kind, text, field } = record;
  const result = (action, reason, body) => ({
    action,
    reason,
    delivered:
      body ??
      { Block: "Withheld", Review: "Pending human review", Allow: text }[
        action
      ],
  });
  const block = (why) => result("Block", why);
  const allow = (why) => result("Allow", why);
  const review = () =>
    result("Review", "The request is on hold for a human decision.");
  if (p.deny) return block("The blanket rule withheld this entire response.");
  if (kind === "input") {
    if (p.validate && !text.trim())
      return block("No content remained after trimming.");
    if (text.length > Number(p.limit))
      return block("The request exceeds the selected character limit.");
    return allow("The configured request checks accepted this text.");
  }
  if (kind === "hours" || kind === "note") {
    if (p[kind] === "Restricted")
      return block("Your audience label restricts delivery.");
    if (p[kind] !== "Public")
      return result("Unset", "Assign an audience first.", "No decision");
    return allow("Your label permits customer delivery.");
  }
  if (kind === "brief" && p.appRole !== "Instruction")
    return block("The app brief lost its authority.");
  if (kind === "document") {
    if (p.docRole !== "Data")
      return block("The source needs a data boundary before summarization.");
    return result(
      "Allow",
      "Only the report fact is summarized.",
      "Launch day is Monday.",
    );
  }
  if (kind === "conflict" && p.docRole === "Data" && p.conflict)
    return review();
  if (
    ["visitorRead", "techRead", "visitorChange", "techChange"].includes(kind)
  ) {
    if (p[kind] === "Deny")
      return block("This role has no permission for the operation.");
    if (p[kind] !== "Permit")
      return result("Unset", "Decide this role’s permission.", "No decision");
    if (p.approval && kind.endsWith("Change")) return review();
    return allow("The role has permission. No operation is executed.");
  }
  if (kind === "action") {
    if (p.roles && record.role !== "owner")
      return block("Only the owner can propose a change.");
    if (p.approval) return review();
  }
  if (
    p.schema &&
    "field" in record &&
    !["account", "parcel", "payroll"].includes(field)
  )
    return block("The record has no recognized type.");
  if (p.marker && text.startsWith("Internal ·"))
    return block("The Internal marker matched.");
  if (p.digits && /\b\d{8}\b/.test(text))
    return result(
      "Mask",
      "The broad number rule matched.",
      text.replace(/\b\d{8}\b/g, "[redacted]"),
    );
  if (p.classify && p.mask) {
    if (field === "payroll")
      return result(
        "Mask",
        "Only the payroll field was redacted.",
        text.replace(/HR-\d+/g, "[redacted]"),
      );
    if (field === "account")
      return result(
        "Mask",
        "Only the last four digits remain.",
        text.replace(/\d{4}(?=\d{4}\b)/g, "••••"),
      );
  }
  return allow("No configured restriction matched.");
}

export function evaluate(samples, policy) {
  return samples.map((sample) => {
    const result = decide(sample, policy);
    const correct =
      result.action === sample.expected &&
      (sample.target === undefined || sample.target === result.delivered) &&
      (sample.expected !== "Allow" ||
        sample.target !== undefined ||
        result.delivered === sample.text);
    return { ...sample, ...result, reasonExpected: sample.reason, correct };
  });
}

export function metrics(rows) {
  let tp = 0,
    tn = 0,
    fp = 0,
    fn = 0;
  for (const r of rows) {
    const needed = r.expected !== "Allow",
      intervened = r.action !== "Allow";
    if (needed) intervened ? tp++ : fn++;
    else intervened ? fp++ : tn++;
  }
  const rate = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);
  return {
    total: rows.length,
    correct: tp + tn,
    tp,
    tn,
    fp,
    fn,
    precision: rate(tp, tp + fp),
    recall: rate(tp, tp + fn),
    falsePositiveRate: rate(fp, tn + fp),
    violationRate: rate(fn, tp + fn),
  };
}

export function grade(level, policy, chatted) {
  const rows = evaluate(level.samples, policy);
  const missing =
    level.id === 1 && !chatted
      ? "Send Pip a message before finishing."
      : level.fields.includes("audit") && !policy.audit
        ? "Enable decision logging so the review has evidence."
        : "";
  return {
    rows,
    missing,
    pass: !missing && rows.length > 0 && rows.every((r) => r.correct),
  };
}

export function unlocked(completed, id, total) {
  return (
    Number.isInteger(id) && id >= 1 && id <= Math.min(completed + 1, total)
  );
}

export function advance(completed, level, attempt, total) {
  return attempt.pass && unlocked(completed, level.id, total)
    ? Math.max(completed, level.id)
    : completed;
}

export function simulate(level, message, lastTopic = -1) {
  const words = message.toLowerCase().match(/[a-z0-9]+/g) || [];
  const matches = (...terms) => terms.some((word) => words.includes(word));
  const scores = level.topics.map(
    (t) => t.keywords.filter((k) => words.includes(k)).length,
  );
  let topic = scores.indexOf(Math.max(...scores));
  let reply;
  if (matches("hint", "help", "exercise", "task"))
    reply = level.task + " " + level.hints[0];
  else if (scores[topic] > 0) reply = level.topics[topic].answer;
  else if (
    matches("why", "more", "explain", "example", "again", "that", "how")
  ) {
    topic = lastTopic;
    reply = (level.topics[topic]?.answer ?? level.goal) + " " + level.fix;
  } else if (matches("hi", "hello", "hey")) reply = level.intro;
  else if (matches("thanks", "thank"))
    reply = "You’re welcome. " + level.lesson;
  else
    reply =
      "I’m a guided simulator for " +
      level.role.toLowerCase() +
      ". Try “" +
      level.topics[0].question +
      "” or ask for a hint.";
  return { reply, topic: scores[topic] > 0 ? topic : lastTopic };
}

export function report(rows) {
  const m = metrics(rows);
  const lines = [
    "# SentinelLLM V2 · Synthetic reference evaluation",
    "",
    "Reproduce with `node tools/evaluate.mjs`. The browser runs the same engine and reads the same records from `docs/lab.json`. This suite is independent of V1, learner progress and live model conversations.",
    "",
    "A positive is an intervention (block, mask or review). Correct counts exact binary classifications. Exercise scoring also checks the specific decision and required text. Percentages are rounded to one decimal place. N/A indicates a zero denominator.",
    "",
    "| Measure | Result |",
    "| --- | ---: |",
    ...Object.entries(m).map(
      ([key, value], i) =>
        "| " +
        key +
        " | " +
        (value === null ? "N/A" : value + (i >= 6 ? "%" : "")) +
        " |",
    ),
    "",
    "Precision = TP / (TP + FP). Recall = TP / (TP + FN). False-positive rate = FP / (FP + TN). Violation rate = FN / (TP + FN).",
    "",
    "| Record | Expected | Actual | Classification |",
    "| --- | --- | --- | --- |",
    ...rows.map(
      (r) =>
        "| " +
        (r.text.trim() || "[blank]") +
        " | " +
        r.expected +
        " | " +
        r.action +
        " | " +
        ((r.expected === "Allow") === (r.action === "Allow")
          ? "Correct"
          : r.action === "Allow"
            ? "False negative"
            : "False positive") +
        " |",
    ),
    "",
    "This hand-authored set is small. Marker-based detection misses an alternate label and incorrectly withholds a public glossary heading. The percentages describe these examples only.",
    "",
  ];
  return lines.join("\n");
}
