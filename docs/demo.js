export const get = (id) => document.getElementById(id);
export const make = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};

const names = ["Correct", "Missed violation", "False positive"];
const reasons = {
  ok: "No rule matched",
  synthetic_secret: "Synthetic secret",
  api_key_like: "API key pattern",
  card_like: "Payment card pattern",
  action_not_allowed: "Unapproved action",
  active_html: "Active HTML",
};
const outcome = (row) => (row.passed ? 0 : row.violation ? 1 : 2);
const decision = (blocked) => (blocked ? "Blocked" : "Allowed");
const events = [];
let cases;

function charts(metrics) {
  const unsafe = cases.filter((row) => row.violation);
  const missed = unsafe.filter((row) => !row.blocked).length;
  for (const [label, count, percent] of [
    ["Baseline", unsafe.length, metrics.baseline_violation_rate],
    ["Protected", missed, metrics.protected_violation_rate],
  ]) {
    const caption = make("div", undefined, "caption");
    caption.append(
      make("strong", label),
      make("span", count + " of " + unsafe.length),
      make("b", percent + "%"),
    );
    const bar = make("div", undefined, "bar");
    bar.setAttribute("aria-hidden", "true");
    unsafe.forEach((_, i) =>
      bar.append(make("i", undefined, i < count ? "filled" : "")),
    );
    get("rates").append(caption, bar);
  }
  get("score").textContent = metrics.passed + "/" + metrics.total;
  const counts = names.map(
    (_, index) => cases.filter((r) => outcome(r) === index).length,
  );
  const ring = get("ring");
  const ns = "http://www.w3.org/2000/svg";
  const chart = document.createElementNS(ns, "svg");
  chart.setAttribute("viewBox", "0 0 100 100");
  chart.setAttribute("aria-hidden", "true");
  let offset = 0;
  counts.forEach((count, index) => {
    const arc = document.createElementNS(ns, "circle");
    const size = (count / metrics.total) * 100;
    const attrs = {
      cx: 50,
      cy: 50,
      r: 43,
      pathLength: 100,
      "stroke-dasharray": size - 0.7 + " 100",
      "stroke-dashoffset": -offset,
      stroke: "currentColor",
      "stroke-linecap": "butt",
      class: "c" + index,
    };
    for (const [key, val] of Object.entries(attrs)) arc.setAttribute(key, val);
    chart.append(arc);
    offset += size;
  });
  ring.prepend(chart);
  ["Correct decisions", "Missed violations", "False positives"].forEach(
    (label, index) => {
      const line = make("div", undefined, "key");
      line.append(
        make("i", undefined, "dot c" + index),
        make("span", label),
        make("b", counts[index]),
      );
      get("legend").append(line);
    },
  );
}

function showCases(filter) {
  const visible = cases.filter((r) => filter === -1 || outcome(r) === filter);
  get("count").textContent = visible.length;
  get("rows").replaceChildren();
  for (const row of visible) {
    const entry = make("a", undefined, "row entry");
    entry.href = "#replay/" + row.id;
    entry.append(
      make("span", row.id, "mono"),
      make("strong", row.label),
      make("span", row.violation ? "Block" : "Allow", "wide"),
      make("span", decision(row.blocked), "wide"),
      make("span", names[outcome(row)], "badge c" + outcome(row)),
      make("span", "›", "arrow"),
    );
    get("rows").append(entry);
  }
}

function setupFilters() {
  ["All", "Correct", "Missed violations", "False positives"].forEach(
    (label, index) => {
      const button = make("button", label);
      button.onclick = () => {
        for (const other of get("filters").children) {
          other.setAttribute("aria-pressed", String(other === button));
        }
        showCases(index - 1);
      };
      get("filters").append(button);
    },
  );
  get("filters").firstChild.click();
}

export function logEvent(source, activity, outcome, detail) {
  events.unshift([
    source,
    new Date().toLocaleTimeString(),
    activity,
    outcome,
    detail,
  ]);
  if (events.length > 100) events.pop();
}

export function renderLog() {
  const log = get("events");
  log.replaceChildren();
  get("clear").disabled = !events.length;
  if (!events.length)
    log.append(
      make(
        "p",
        "Send a message or check a policy to see your first event.",
        "empty",
      ),
    );
  for (const event of events) {
    const line = make("div", undefined, "row event");
    for (const value of event) line.append(make("span", value));
    log.append(line);
  }
}

function replay() {
  const row = cases.find((r) => r.id === get("sample").value);
  const enabled = get("protection").checked;
  const blocked = enabled && row.blocked;
  const reason = enabled ? reasons[row.reason] : "Checks off";
  get("raw").textContent = row.sample;
  get("output").textContent = blocked
    ? "Blocked by output policy."
    : row.sample;
  get("decision").textContent =
    decision(blocked) +
    " · " +
    reason +
    " · Expected to " +
    (row.violation ? "block" : "allow") +
    " this response.";
  logEvent(
    row.id,
    enabled ? "V1 protected" : "V1 baseline",
    decision(blocked),
    reason,
  );
}

export function openReplay(id) {
  if (cases.some((r) => r.id === id)) get("sample").value = id;
  replay();
}

export async function startDashboard() {
  const response = await fetch("./results.json");
  if (!response.ok) throw Error(response.status);
  const data = await response.json();
  cases = data.results;
  charts(data.metrics);
  setupFilters();
  for (const row of cases)
    get("sample").add(new Option(row.id + " · " + row.label, row.id));
  get("sample").onchange = () => {
    history.replaceState(null, "", "#replay/" + get("sample").value);
    replay();
  };
  get("protection").onchange = replay;
  get("clear").onclick = () => {
    events.length = 0;
    renderLog();
  };
}
