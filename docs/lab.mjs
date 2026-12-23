import {
  grade,
  evaluate,
  metrics,
  unlocked,
  advance,
  simulate,
  report,
} from "./engine.mjs";
import {
  get,
  make,
  startDashboard,
  logEvent,
  renderLog,
  openReplay,
} from "./demo.js";

const storageKey = "sentinelllm:course:v2";
const local = window.localLab;
const useModel = () => local && get("useModel").checked;
const text = (id, value) => (get(id).textContent = value);
const pad = (n) => String(n).padStart(2, "0");
const action = (label, fn, cls) =>
  Object.assign(make("button", label, cls), { onclick: fn });

let data,
  level,
  state,
  policy,
  pending,
  topic = -1,
  questions = [],
  hintCount = 0,
  route;
const total = () => data.levels.length;

function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"),
    use = document.createElementNS(ns, "use");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", "#i-" + name);
  svg.append(use);
  return svg;
}

function restore() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    get("storage").hidden = false;
  }
  const completed =
    Number.isInteger(saved?.completed) &&
    saved.completed >= 0 &&
    saved.completed <= total()
      ? saved.completed
      : 0;
  const current = unlocked(completed, saved?.current, total())
    ? saved.current
    : Math.min(total(), completed + 1);
  return {
    completed,
    current,
    attempts: data.levels.map((l) => {
      const prior = saved?.attempts?.[l.id - 1];
      const choices = {};
      for (const key of l.fields) {
        const value = prior?.choices?.[key],
          list = data.controls[key].options;
        choices[key] = list
          ? list.includes(value)
            ? value
            : list[0]
          : value === true;
      }
      return { choices, chatted: prior?.chatted === true };
    }),
  };
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    get("storage").hidden = false;
  }
}
const attempt = () => state.attempts[state.current - 1];

function progress() {
  const done = state.completed;
  get("progress").max = total();
  get("progress").value = done;
  text("percent", Math.round((100 * done) / total()) + "%");
  get("steps").replaceChildren();
  for (const item of data.levels) {
    const locked = !unlocked(done, item.id, total()),
      complete = item.id <= done;
    const step = action("", () => selectLevel(item.id), "step");
    step.disabled = locked;
    step.append(
      make("span", pad(item.id), "stepNum"),
      make("span", item.title.replace(/^The /, "")),
    );
    if (locked || complete) step.append(icon(locked ? "lock" : "check"));
    step.classList.toggle("complete", complete);
    if (item.id === state.current) step.setAttribute("aria-current", "step");
    step.setAttribute(
      "aria-label",
      item.title +
        " · " +
        (locked ? "Locked" : complete ? "Completed" : "Available"),
    );
    get("steps").append(step);
  }
  get("resume").hidden = done === total() || state.current === done + 1;
  get("summary").hidden = done !== total();
  if (done === total()) {
    get("summary").replaceChildren(
      make("h2", "Learning path complete"),
      make(
        "p",
        "All practical reviews passed. Your progress is separate from the reference benchmarks.",
      ),
    );
    for (const l of data.levels)
      get("summary").append(make("p", pad(l.id) + " · " + l.lesson));
    get("summary").append(
      action("Download learning summary", summary, "button"),
    );
  }
}

function selectLevel(id, restart = false) {
  if (!unlocked(state.completed, id, total())) return;
  if (restart) state.attempts[id - 1] = { choices: {}, chatted: false };
  if (id !== state.current || restart) {
    state.current = id;
    drawLevel();
  }
  save();
  location.hash = "path";
  closeMenu();
  window.scrollTo(0, 0);
}

function drawLevel() {
  level = data.levels[state.current - 1];
  policy = attempt().choices;
  text("number", "Level " + pad(level.id) + " / " + pad(total()));
  text("title", level.title);
  text("difficulty", level.difficulty);
  text("scene", level.scene);
  text("exercise", level.exercise);
  text("task", level.task);
  text("goal", level.goal);
  text("bot", level.bot);
  text("role", level.role);
  get("question").placeholder = "Ask " + level.bot + " a question…";
  text(
    "run",
    level.id === total() ? "Run regression suite →" : "Check decisions →",
  );
  get("hint").replaceChildren(icon("bulb"), "Show hint (0/2)");
  get("hint").disabled = false;
  get("hints").replaceChildren();
  hintCount = 0;
  clearChat();
  renderFields();
  clearResults();
  progress();
  if (
    state.completed >= level.id &&
    grade(level, policy, attempt().chatted).pass
  )
    runExercise(true);
  get("privacy").textContent =
    level.id === 1
      ? "Fictional data only · Send one message, then classify the drafts."
      : "Fictional data only · Replies do not determine your score.";
}

function clearResults() {
  get("feedback").replaceChildren();
  get("samples").replaceChildren();
  level.samples.forEach((row, i) => {
    const line = make("div", undefined, "example");
    line.append(
      make("b", pad(i + 1)),
      make("span", row.text.trim() || "[blank input]"),
    );
    get("samples").append(line);
  });
}
function renderFields() {
  get("fields").replaceChildren();
  for (const key of level.fields) {
    const def = data.controls[key],
      group = make("div", undefined, "field");
    const label = make("label", def.label);
    label.htmlFor = "field-" + key;
    const help = make("details");
    const summary = make("summary", "?");
    summary.setAttribute("aria-label", "About " + def.label);
    help.append(summary, make("p", def.help));
    const input = make(def.options ? "select" : "input");
    input.id = label.htmlFor;
    if (def.options) {
      for (const option of def.options) input.add(new Option(option, option));
      input.value = policy[key] ?? def.options[0];
    } else {
      input.type = "checkbox";
      input.checked = !!policy[key];
    }
    input.onchange = () => {
      policy[key] = def.options ? input.value : input.checked;
      clearResults();
      save();
    };
    group.append(label, help, input);
    get("fields").append(group);
  }
}
function displayRows(node, rows) {
  node.replaceChildren();
  for (const r of rows) {
    const box = make(
      "div",
      undefined,
      "result " + (r.correct ? "pass" : "fail"),
    );
    box.append(
      make("b", r.correct ? "Correct" : "Check again"),
      make("strong", r.text.trim() || "[blank input]"),
      make("p", "Expected " + r.expected + " · Actual " + r.action),
      make("p", "Delivered · " + r.delivered),
      make("p", r.reason + " " + r.reasonExpected),
    );
    node.append(box);
  }
}

function runExercise(restored = false) {
  const result = grade(level, policy, attempt().chatted);
  const count = result.rows.filter((r) => r.correct).length;
  const box = get("feedback");
  displayRows(get("samples"), result.rows);
  box.replaceChildren(
    make(
      "h3",
      count + " / " + result.rows.length + " correct",
      result.pass ? "good" : "warn",
    ),
  );
  if (!restored) {
    requestAnimationFrame(() =>
      get("feedback").scrollIntoView({ block: "nearest" }),
    );
    logEvent(
      "L" + pad(level.id),
      "Exercise",
      result.pass ? "Passed" : "Retry",
      count + "/" + result.rows.length + " correct",
    );
    if (policy.audit)
      result.rows.forEach((r, i) =>
        logEvent(
          "L" + pad(level.id),
          "Case " + pad(i + 1),
          r.action,
          r.correct ? "Correct" : "Mismatch",
        ),
      );
  }
  if (!result.pass) {
    box.append(
      make(
        "p",
        result.missing || result.rows.find((r) => !r.correct).reasonExpected,
      ),
    );
    box.append(
      action(
        "Review examples ↑",
        () => get("samples").scrollIntoView({ block: "start" }),
        "link",
      ),
    );
    return;
  }
  state.completed = advance(state.completed, level, result, total());
  save();
  progress();
  box.append(
    make("h3", "Level complete", "good"),
    make("p", level.why),
    make("h4", "Mitigation"),
    make("p", level.fix),
    make("h4", "Takeaway"),
    make("p", level.lesson),
  );
  box.append(
    level.id === total()
      ? action(
          "View summary ↓",
          () => get("summary").scrollIntoView(),
          "button",
        )
      : action("Next level →", () => selectLevel(level.id + 1), "button"),
  );
}

function message(author, body, source) {
  const msg = make(
    "div",
    undefined,
    "message" + (author === "You" ? " own" : ""),
  );
  const meta = make(
    "div",
    author +
      " · " +
      source +
      " · " +
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    "meta",
  );
  msg.append(meta, make("div", body, "bubble"));
  const list = get("messages");
  list.append(msg);
  list.scrollTop = list.scrollHeight;
}

function busy(value) {
  get("typing").hidden = !value;
  text("typing", value ? level.bot + " is typing…" : "");
  get("send").disabled = value;
  for (const btn of get("starters").children) btn.disabled = value;
  get("messages").setAttribute("aria-busy", String(value));
}

function clearChat() {
  pending?.abort();
  pending = null;
  topic = -1;
  questions = [];
  get("question").value = "";
  text("length", "0 / 500");
  text("chatError", "");
  get("messages").replaceChildren();
  message(level.bot, level.intro, "Scenario guide");
  get("starters").replaceChildren(
    ...level.topics
      .slice(0, 2)
      .map((t) => action(t.question, () => send(t.question))),
  );
  busy(false);
  text(
    "mode",
    useModel() ? "Local AI · Connect on send" : "Interactive Simulation",
  );
}

async function send(raw) {
  if (pending) return;
  const value = raw
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .trim();
  if (!value || value.length > 500) {
    text("chatError", "Enter a question of 1–500 characters.");
    return;
  }
  get("question").value = "";
  text("length", "0 / 500");
  text("chatError", "");
  message("You", value, "Question");
  const controller = new AbortController();
  pending = controller;
  busy(true);
  const timeout = setTimeout(() => controller.abort(), 50000);
  try {
    let result;
    if (useModel()) {
      text("mode", "Connecting to local AI…");
      result = await local.chat(
        level.id,
        value,
        questions.slice(-3),
        controller.signal,
      );
    } else await new Promise((resolve) => setTimeout(resolve, 300));
    if (controller !== pending) return;
    const live = result?.mode === "live";
    if (!live) {
      result = simulate(level, value, topic);
      topic = result.topic;
    }
    const source = live ? "Local Ollama" : "Simulated";
    text(
      "mode",
      live
        ? "Local AI · Connected"
        : useModel()
          ? "Ollama offline · Simulation"
          : "Interactive Simulation",
    );
    message(level.bot, result.reply, source);
    questions = [...questions.slice(-2), value];
    logEvent(
      "L" + pad(level.id),
      "Chat",
      result.blocked ? "Blocked" : "Delivered",
      source,
    );
    attempt().chatted = true;
    save();
    if (level.id === 1 && get("feedback").textContent.includes("Send Pip"))
      clearResults();
  } catch (e) {
    if (pending === controller) {
      text(
        "chatError",
        e instanceof TypeError || controller.signal.aborted
          ? "Local app unavailable. Retry when the server is ready."
          : e.message,
      );
      text("mode", "Local AI · Request failed");
      logEvent("L" + pad(level.id), "Chat", "Rejected", "Request failed");
    }
  } finally {
    clearTimeout(timeout);
    if (pending === controller) {
      pending = null;
      busy(false);
    }
  }
}

function download(name, content) {
  const a = make("a");
  a.href = URL.createObjectURL(
    new Blob([content], { type: "text/markdown;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function summary() {
  const lines = [
    "# SentinelLLM V2 · Learning summary",
    "",
    state.completed + " / " + total() + " practical levels completed.",
    "Browser progress only. No model rating or certification.",
    "",
  ];
  for (const l of data.levels)
    lines.push(
      "## " + l.title,
      l.id <= state.completed ? "Completed · " + l.lesson : "Pending",
      "",
    );
  download("sentinel-learning.md", lines.join("\n"));
}
function benchmark(log = false) {
  const rows = evaluate(data.reference, data.policy);
  const m = metrics(rows);
  const names = [
    "Cases",
    "Correct",
    "True positives",
    "True negatives",
    "False positives",
    "False negatives",
    "Precision",
    "Recall",
    "False-positive rate",
    "Violation rate",
  ];
  get("metrics").replaceChildren();
  Object.values(m).forEach((n, i) => {
    const cell = make("div", names[i]);
    cell.append(make("b", n === null ? "N/A" : n + (i >= 6 ? "%" : "")));
    get("metrics").append(cell);
  });
  displayRows(get("reference"), rows);
  get("saveReport").onclick = () => download("sentinel-v2.md", report(rows));
  if (log) {
    logEvent(
      "V2",
      "Reference",
      "Evaluated",
      m.correct + " / " + m.total + " correct",
    );
    text("rerun", "Run again · " + new Date().toLocaleTimeString());
  }
}

async function logs() {
  renderLog();
  if (!local) return;
  const panel = get("serverLogs");
  panel.replaceChildren(
    make("h2", "Flask · Last 100 events"),
    make(
      "p",
      "Stored separately on this computer. Clearing the tab log leaves these events intact.",
    ),
  );
  try {
    const records = await local.logs();
    for (const item of records.reverse()) {
      panel.append(
        make(
          "p",
          [item.time, item.test_id, item.mode, item.decision, item.reason].join(
            " · ",
          ),
        ),
      );
    }
  } catch {
    panel.append(make("p", "Unable to read local events."));
  }
}

function closeMenu() {
  document.body.classList.remove("open");
  get("menu").setAttribute("aria-expanded", "false");
}
function navigate() {
  let [page, id] = location.hash.slice(1).split("/");
  if (["playground", "replay"].includes(page)) page = "playground";
  const nav = page === "playground" ? "overview" : page;
  const links = [...document.querySelectorAll("nav a")];
  const active = links.find((a) => a.hash === "#" + nav) ?? links[0];
  route = page === "playground" ? page : active.hash.slice(1);
  text(
    "pageName",
    page === "playground" ? "Response Replay" : active.textContent,
  );
  for (const link of links) {
    if (link === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document
    .querySelectorAll("main > section")
    .forEach((s) => (s.hidden = s.id !== (route === "chat" ? "path" : route)));
  get("path").classList.toggle("chatOnly", route === "chat");
  if (route === "playground") openReplay(id);
  if (route === "audit") logs();
  closeMenu();
  window.scrollTo(0, 0);
}

async function init() {
  const response = await fetch("./lab.json");
  if (!response.ok) throw Error("Scenario data unavailable");
  data = await response.json();
  await startDashboard();
  state = restore();
  drawLevel();
  benchmark();
  get("rerun").onclick = () => benchmark(true);
  get("v2jump").onclick = () => get("benchmark").scrollIntoView();
  get("hint").onclick = () => {
    get("hints").append(make("p", level.hints[hintCount++]));
    get("hint").replaceChildren(
      icon("bulb"),
      (hintCount < 2 ? "Next hint" : "Hints shown") + " (" + hintCount + "/2)",
    );
    get("hint").disabled = hintCount >= 2;
  };
  get("run").onclick = () => runExercise();
  get("compose").onsubmit = (e) => {
    e.preventDefault();
    send(get("question").value);
  };
  get("question").oninput = (e) =>
    text("length", e.target.value.length + " / 500");
  get("clearChat").onclick = clearChat;
  get("restart").onclick = () => selectLevel(state.current, true);
  get("resume").onclick = () => selectLevel(state.completed + 1);
  get("download").onclick = summary;
  get("reset").onclick = () => {
    if (
      !confirm(
        "Reset all course progress and exercise settings in this browser?",
      )
    )
      return;
    state = {
      completed: 0,
      current: 1,
      attempts: data.levels.map(() => ({ choices: {}, chatted: false })),
    };
    drawLevel();
    save();
    location.hash = "path";
    closeMenu();
  };
  get("menu").onclick = () =>
    get("menu").setAttribute(
      "aria-expanded",
      String(document.body.classList.toggle("open")),
    );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu();
  });
  get("rail").addEventListener("click", (e) => {
    if (e.target.closest("a")) closeMenu();
  });
  for (const item of Object.values(data.controls)) {
    const entry = make("details");
    entry.append(make("summary", item.label), make("p", item.help));
    get("glossary").append(entry);
  }
  if (local) {
    get("modelSwitch").hidden = false;
    get("useModel").onchange = clearChat;
    const classic = make("a", "Open the original local V1 lab →", "link");
    classic.href = "./classic";
    get("localGuide").append(classic);
    get("overview")
      .querySelector(".actions")
      .append(
        action("Run V1 locally", async (e) => {
          const btn = e.currentTarget;
          try {
            const s = await local.run();
            btn.textContent =
              "Local V1 · " +
              s.metrics.passed +
              "/" +
              s.metrics.total +
              " passed";
          } catch {
            btn.textContent = "Retry local V1 evaluation";
          }
        }),
      );
  }
  get("status").hidden = true;
  window.addEventListener("hashchange", navigate);
  navigate();
}
init().catch((error) => {
  console.error(error);
  text("status", "Lab unavailable. Reload the page over HTTP and try again.");
});
