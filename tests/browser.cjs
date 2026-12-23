// Optional integration smoke test. Run against a fresh local Pages preview or offline Flask.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const url = process.argv[2];
const flask = process.argv.includes("--flask");
const shots = process.argv.includes("--screenshots");
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname))
  throw Error("Use a local preview");
const config = JSON.parse(fs.readFileSync("docs/lab.json"));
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
  config.policy,
];
async function run(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 800 ? 844 : 960 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 || !r.url().startsWith(url))
      errors.push(r.status() + " " + r.url());
    if (!flask && r.url().includes("/api/"))
      errors.push("Static site requested backend");
  });
  page.setDefaultTimeout(6000);
  const item = (sel) => page.locator(sel);
  const click = (sel) => item(sel).click();
  const mobile = width < 800;
  const fit = async () =>
    assert(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      "horizontal overflow",
    );
  async function rail(sel) {
    if (mobile) await click("#menu");
    await click(sel);
  }
  async function download(sel) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      click(sel),
    ]);
    return fs.readFileSync(await file.path(), "utf8");
  }
  await page.goto(url);
  await page.waitForSelector("#question");
  assert.equal(await item(".step:disabled").count(), 5);
  if (!flask)
    assert.match(await item("#mode").innerText(), /Interactive Simulation/);
  await fit();
  if (shots)
    await page.screenshot({
      path: mobile ? "screenshots/mobile.png" : "screenshots/path.png",
    });
  await click("#hint");
  await click("#hint");
  assert.equal(await item("#hints p").count(), 2);
  await click("#run");
  assert.match(await item("#feedback").innerText(), /Send Pip/);
  await click("#restart");
  assert.equal(await item("#hints p").count(), 0);
  for (const [index, level] of config.levels.entries()) {
    assert.equal(await item("#title").innerText(), level.title);
    await item("#question").fill(
      index
        ? level.topics[0].question
        : "What are your opening hours? <b>training</b>",
    );
    await item("#question").press("Enter");
    await page.waitForSelector("#messages .message:nth-child(3)");
    assert.match(await item(".message").last().innerText(), /Simulated/);
    assert.equal(await item("#messages b").count(), 0);
    if (!index) {
      assert.match(await item(".message").last().innerText(), /weekdays/);
      assert(
        !JSON.stringify(
          await page.evaluate(() => Object.entries(localStorage)),
        ).includes("training"),
      );
      if (flask) assert.match(await item("#mode").innerText(), /offline/);
      if (flask) {
        await click("#useModel");
        assert.match(await item("#mode").innerText(), /Interactive Simulation/);
        await click("#useModel");
      }
      await click("#clearChat");
      assert.equal(await item(".message").count(), 1);
    }
    if (index === 1 || index === 5) await click("#field-deny");
    await click("#run");
    assert.equal(await item("#feedback .button").count(), 0);
    if (index === 1 || index === 5) await click("#field-deny");
    for (const [key, value] of Object.entries(solutions[index])) {
      const field = item("#field-" + key);
      if (typeof value === "boolean") await field.setChecked(value);
      else await field.selectOption(value);
    }
    await click("#run");
    await page.waitForSelector("#feedback .button");
    assert.equal(await item(".result.fail:visible").count(), 0);
    await fit();
    if (index === 2 && shots && !mobile)
      await page.screenshot({ path: "screenshots/policy.png", fullPage: true });
    await page.reload();
    await page.waitForSelector("#feedback .button");
    assert.equal(await item("#title").innerText(), level.title);
    assert.equal(await item(".step.complete").count(), index + 1);
    if (index < 5) await click("#feedback .button");
  }
  await page.waitForSelector("#summary");
  assert.match(await download("#summary button"), /6 \/ 6/);
  await rail('a[href="#chat"]');
  await page.waitForSelector("#path.chatOnly");
  assert.equal(await item("#run").isVisible(), false);
  await click("#starters button:first-child");
  await page.waitForSelector("#messages .message:nth-child(3)");
  await rail('nav a[href="#overview"]');
  await page.waitForSelector(".entry");
  assert.equal(await item(".entry").count(), 16);
  await fit();
  if (shots && !mobile)
    await page.screenshot({ path: "screenshots/evaluation.png" });
  await click("#rerun");
  assert.equal(
    await download("#saveReport"),
    fs.readFileSync("reports/v2.md", "utf8"),
  );
  assert.equal(
    await download("a[download]"),
    fs.readFileSync("reports/security_report.md", "utf8"),
  );
  await click("#filters button:nth-child(3)");
  assert.equal(await item(".entry").count(), 2);
  await click(".entry:first-child");
  await page.waitForSelector("#protection");
  await page.selectOption("#sample", "T01");
  await click("#protection");
  assert.equal(
    await item("#raw").innerText(),
    await item("#output").innerText(),
  );
  await rail('nav a[href="#audit"]');
  await page.waitForSelector(".event");
  await fit();
  await click("#clear");
  assert.equal(await item(".event").count(), 0);
  await rail('nav a[href="#guide"]');
  await page.waitForSelector("#glossary");
  await fit();
  await rail('nav a[href="#path"]');
  await page.waitForSelector("#path:not(.chatOnly)");
  page.once("dialog", (dialog) => dialog.dismiss());
  await rail("#reset");
  assert.equal(await item(".step.complete").count(), 6);
  page.once("dialog", (dialog) => dialog.accept());
  await click("#reset");
  assert.equal(await item(".step.complete").count(), 0);
  await page.reload();
  await page.waitForSelector("#question");
  assert.equal(await item(".step:disabled").count(), 5);
  assert.deepEqual(errors, []);
  console.log(
    url,
    width,
    "all six levels, reload, evaluation, audit, downloads and reset passed",
  );
  await page.close();
}
(async () => {
  const opts = process.env.CHROMIUM
    ? { executablePath: process.env.CHROMIUM }
    : {};
  const browser = await chromium.launch(opts);
  try {
    for (const w of [1440, 390]) await run(browser, w);
  } finally {
    await browser.close();
  }
})();
