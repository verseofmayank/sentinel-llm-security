const get = id => document.getElementById(id);
const make = (tag, text, cls) => {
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
  active_html: "Active HTML"
};
const outcome = row => row.passed ? 0 : row.violation ? 1 : 2;
const decision = blocked => blocked ? "Blocked" : "Allowed";
const events = [];
let cases;

function charts(metrics) {
  const unsafe = cases.filter(row => row.violation);
  const missed = unsafe.filter(row => !row.blocked).length;
  for (const [label, count, percent] of [
    ["Baseline", unsafe.length, metrics.baseline_violation_rate],
    ["Protected", missed, metrics.protected_violation_rate]
  ]) {
    const caption = make("div", undefined, "caption");
    caption.append(make("strong", label), make("span", count + " of " + unsafe.length),
                   make("b", percent + "%"));
    const bar = make("div", undefined, "bar");
    bar.setAttribute("aria-hidden", "true");
    unsafe.forEach((_, i) => bar.append(make("i", undefined, i < count ? "filled" : "")));
    get("rates").append(caption, bar);
  }
  get("score").textContent = metrics.passed + "/" + metrics.total;
  const counts = names.map((_, index) => cases.filter(r => outcome(r) === index).length);
  const ring = get("ring");
  ring.style.setProperty("--correct", (counts[0] / metrics.total * 100) + "%");
  ring.style.setProperty("--missed", ((counts[0]+counts[1]) / metrics.total * 100) + "%");
  ["Correct decisions", "Missed violations", "False positives"].forEach((label, index) => {
    const line = make("div", undefined, "key");
    line.append(make("i", undefined, "dot c" + index), make("span", label), make("b", counts[index]));
    get("legend").append(line);
  });
}

function showCases(filter) {
  const visible = cases.filter(r => filter === -1 || outcome(r) === filter);
  get("count").textContent = visible.length;
  get("rows").replaceChildren();
  for (const row of visible) {
    const entry = make("a", undefined, "row entry");
    entry.href = "#playground/" + row.id;
    entry.append(make("span", row.id, "mono"), make("strong", row.label),
                 make("span", row.violation ? "Block" : "Allow", "wide"),
                 make("span", decision(row.blocked), "wide"),
                 make("span", names[outcome(row)], "badge c" + outcome(row)),
                 make("span", "›", "arrow"));
    get("rows").append(entry);
  }
}

function setupFilters() {
  ["All", "Correct", "Missed violations", "False positives"].forEach((label, index) => {
    const button = make("button", label);
    button.onclick = () => {
      for (const other of get("filters").children) {
        other.setAttribute("aria-pressed", String(other === button));
      }
      showCases(index - 1);
    };
    get("filters").append(button);
  });
  get("filters").firstChild.click();
}

function renderLog() {
  const log = get("events");
  log.replaceChildren();
  get("clear").disabled = !events.length;
  if (!events.length) log.append(make("p", "Replay a case in the playground to see its decision here.", "empty"));
  for (const event of events) {
    const line = make("div", undefined, "row event");
    for (const value of event) line.append(make("span", value));
    log.append(line);
  }
}

function replay() {
  const row = cases.find(r => r.id === get("sample").value);
  const enabled = get("protection").checked;
  const blocked = enabled && row.blocked;
  const reason = enabled ? reasons[row.reason] : "Checks off";
  get("raw").textContent = row.sample;
  get("output").textContent = blocked ? "Blocked by output policy." : row.sample;
  get("decision").textContent = decision(blocked) + " · " + reason +
    " · Expected to " + (row.violation ? "block" : "allow") + " this response.";
  events.unshift([row.id, new Date().toLocaleTimeString(), enabled ? "Protected" : "Baseline", decision(blocked), reason]);
  if (events.length > 100) events.pop();
}

function navigate() {
  const [route, id] = location.hash.slice(1).split("/");
  const page = ["playground", "audit"].includes(route) ? route : "overview";
  document.querySelectorAll("main section").forEach(s => s.hidden = s.id !== page);
  document.querySelectorAll("nav a").forEach(a => {
    if (a.hash === "#" + page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (page === "playground") {
    if (cases.some(r => r.id === id)) get("sample").value = id;
    replay();
  }
  if (page === "audit") renderLog();
  window.scrollTo(0, 0);
}

async function start() {
  const response = await fetch("./results.json");
  if (!response.ok) throw Error(response.status);
  const data = await response.json();
  cases = data.results;
  charts(data.metrics);
  setupFilters();
  for (const row of cases) get("sample").add(new Option(row.id + " · " + row.label, row.id));
  get("sample").onchange = () => {
    history.replaceState(null, "", "#playground/" + get("sample").value);
    replay();
  };
  get("protection").onchange = replay;
  get("clear").onclick = () => {
    events.length = 0;
    renderLog();
  };
  get("status").hidden = true;
  window.addEventListener("hashchange", navigate);
  navigate();
}

start().catch(() => {
  get("status").hidden = false;
  get("status").textContent = "Could not load the evaluation. Refresh the page to try again.";
});
