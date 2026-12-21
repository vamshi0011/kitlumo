import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import c from "@sparticuz/chromium";
import { PDFDocument } from "pdf-lib";
import { server } from "./server.js";
import { languages } from "./search-pages.js";

// Check the generated HTML, including pages not visited by the interactive suite.
const files = new Set(readdirSync("dist", { recursive: true }));
let pages = 0, references = 0;
for (const file of files) {
  if (!file.endsWith(".html")) continue;
  pages++;
  const html = readFileSync("dist/" + file, "utf8");
  assert(!/src="\/(?:app|features|lab|tool|nine|studio|typing|intent)\.js"/.test(html), file);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, new Set(ids).size, "Duplicate ID in " + file);
  for (const tag of [/<h1\b/g, /<title>/g, /name="description"/g]) {
    assert.equal(html.match(tag)?.length, 1, file + " " + tag);
  }
  for (const [, value] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (value.startsWith("#")) assert(ids.includes(value.slice(1)), file + value);
    if (!value.startsWith("/")) continue;
    const path = new URL(value, "https://test.invalid").pathname;
    assert(files.has(path.slice(1) + (path.endsWith("/") ? "index.html" : "")), file + value);
    references++;
  }
}
console.log(pages, "HTML pages and", references, "local references checked");
const browser = await chromium.launch({ args: c.args, executablePath: await c.executablePath() });
server.listen(4797, "127.0.0.1");
try {
  const origin = "http://127.0.0.1:4797";
  const p = await browser.newPage({
    baseURL: origin, hasTouch: true, reducedMotion: "reduce",
    viewport: { width: 320, height: 760 },
  });
  await p.addInitScript(() => Object.defineProperty(navigator, "maxTouchPoints", {value: 5}));
  const errors = [];
  p.on("pageerror", e => errors.push(String(e)));
  p.on("response", r => { if (r.status() >= 400) errors.push(r.url()); });
  p.on("request", r => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== origin)
      errors.push(r.url());
  });
  await p.goto("/");
  const routes = await p.locator("article[data-id] a").evaluateAll(links => links.map(a => a.pathname));
  const tools = new Set([...routes, ...readdirSync("dist/en").map(id => "/en/" + id + "/")]);
  assert(tools.size >= 110);
  const paths = new Set([...tools, ...languages.flatMap(({ lang }) =>
    ["", "typing-test/", "cgpa-percentage/", "office-export/"].map(
      slug => (lang === "en" ? "/" : "/" + lang + "/") + slug
    ))]);
  const layout = [];
  for (const path of paths) {
    await p.goto(path);
    await p.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 768, 1366]) {
      await p.setViewportSize({ width, height: 760 });
      const excess = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (excess > 1) layout.push([path, width, excess]);
    }
  }
  console.log(tools.size, "tool routes,", paths.size, "pages at four widths");
  assert.deepEqual(layout, []);
  await p.setViewportSize({ width: 320, height: 760 });
  await p.goto("/te/office-export/");
  await p.locator('.nNav a[href$="#search"]').click();
  await p.waitForURL("**/te/#search");
  await p.waitForFunction(() => document.activeElement === document.querySelector("#search"));
  await p.goto("/office-export/");
  const select = p.locator("#workbench select").first();
  const pick = p.locator("#workbench input[type=file]").first();
  const start = p.locator("#workbench [type=submit]");
  const note = p.locator("#workbench form small").first();
  await select.waitFor();
  assert.match(await note.innerText(), /≤ 50$/);
  await select.selectOption("csv");
  assert.match(await note.innerText(), /≤ 12$/);
  const run = async () => {
    await start.click();
    await p.waitForSelector("#workbench [type=submit]:enabled");
  };
  const pdf = await PDFDocument.create();
  for (let i = 1; i <= 13; i++) pdf.addPage([300, 300]).drawText("Row " + i, {x: 30, y: 200});
  await pick.setInputFiles({ name: "limits.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()) });
  await run();
  assert.match(await p.innerText("#diagnosis"), /Too many pages/);
  assert.equal(await p.locator("#results a").count(), 0);
  await select.selectOption("xlsx");
  await run();
  assert.equal(await p.locator('#results a[download$=".xlsx"]').count(), 1);
  await select.selectOption("pptx");
  await p.evaluate(() => {
    const form = document.querySelector("#workbench form");
    form.requestSubmit();
    [...form.querySelectorAll("button")].find(b => b.textContent === "Cancel").click();
  });
  await select.selectOption("xlsx");
  await run();
  assert.equal(await p.locator("#results img").count(), 0);
  assert.equal(await p.locator("#results a[download]").count(), 1);
  await pick.setInputFiles({ name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a PDF") });
  await run();
  assert.match(await p.innerText("#diagnosis"), /readable PDF/);
  assert.equal(await p.locator("#results > *").count(), 0);
  assert.equal(await p.locator("#results").getAttribute("aria-busy"), null);
  assert.deepEqual(errors, []);
  // Simulate one missing lazy chunk during a rollout, independently of the
  // normal test context and its offline cache.
  const fresh = await browser.newPage({ baseURL: origin, serviceWorkers: "block" });
  await fresh.route("**/manager-*.js", route => route.abort(), { times: 1 });
  await fresh.goto("/upload-error-fixer/");
  const retry = fresh.getByRole("button", { name: "Retry" });
  await retry.waitFor({timeout: 10000});
  assert(!/https?:/.test(await fresh.innerText("#diagnosis")));
  await retry.click();
  await fresh.waitForSelector("#workbench textarea");
  await fresh.fill("textarea", "Photo 1,200x800");
  await fresh.locator("form select").selectOption("photo");
  await fresh.click("#workbench [type=submit]");
  await fresh.waitForSelector("#diagnosis.warning15");
  assert.equal(await fresh.locator("#results a").count(), 0);
  await fresh.fill("textarea", "Photo 300x400 px under 100 KB");
  await fresh.click("#workbench [type=submit]");
  await fresh.waitForSelector("#results a");
  const link = new URL(await fresh.locator("#results a").getAttribute("href"), fresh.url());
  assert.deepEqual(Object.fromEntries(link.searchParams), { w: "300", h: "400", kb: "100" });
  await fresh.close();
  console.log("Failed module recovery and photo target checks passed");
  console.log("Mobile navigation, page limits, cancellation, retry and stale result checks passed");
} finally {
  await browser.close();
  server.close();
}
