const $ = id => document.getElementById(id);
// textContent only: model output is never parsed as HTML.
const el = (tag, text, cls) => Object.assign(document.createElement(tag), {textContent: text, className: cls || ""});
async function post(url, body) {
  const res = await fetch(url, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
function table(node, rows) {
  node.replaceChildren();
  if (!rows.length) return;
  [Object.keys(rows[0]), ...rows.map(Object.values)].forEach((r, i) => {
    const tr = node.insertRow();
    r.forEach(v => tr.append(el(i ? "td" : "th", String(v))));
  });
}
async function logs() { table($("logtable"), (await (await fetch("/api/logs")).json()).reverse()); }
$("refresh").onclick = logs;
$("run").onclick = async () => {
  try {
    const d = await post("/api/tests", {}), m = d.metrics;
    $("cards").replaceChildren(...Object.entries(m).map(([k, v]) => {
      const c = el("div", k.replaceAll("_", " "), "card");
      c.append(el("b", k.includes("rate") ? v + "%" : v));
      return c;
    }));
    $("chart").replaceChildren(...["baseline", "protected"].map(n => {
      const v = m[n + "_violation_rate"], b = el("div", `${n}: ${v}% violations`, "bar");
      b.style.width = Math.max(v, 2) + "%";
      return b;
    }));
    table($("results"), d.results);
    logs();
  } catch (e) { $("chart").textContent = "Error: " + e.message; }
};
$("send").onclick = async () => {
  const message = $("msg").value, button = $("send");
  button.disabled = true; button.textContent = "Waiting…";
  try {
    const d = await post("/api/chat", {message, protected: $("protected").checked});
    $("messages").append(el("p", `You: ${message}`), el("p", `[${d.mode}] ${d.reply}`, d.blocked ? "bad" : "good"));
    logs();
  } catch (e) { $("messages").append(el("p", "Error: " + e.message, "bad")); }
  button.disabled = false; button.textContent = "Send";
};
logs();
