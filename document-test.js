import assert from "node:assert/strict";
import fs from "node:fs";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { PDFDocument, decodePDFRawStream, PDFRawStream } from "pdf-lib";
import { unzipSync, strFromU8 } from "fflate";
import { server } from "./server.js";
const doc = await PDFDocument.create();
const first = doc.addPage([600, 780]);
first.drawText("Original heading", { x: 36, y: 730, size: 18 });
const grid = [
  ["Subject", "Max marks", "Score"],
  ["English", "100", "85"],
  ["Math", "100", "92"],
  ["Science", "100", "81"],
];
for (const [n, row] of grid.entries())
  for (const [j, value] of row.entries())
    first.drawText(value, { x: 36 + j * 173, y: 670 - 32 * n, size: 12 });
doc.addPage([600, 780]);
doc.addPage([600, 780]).drawText("Last page", { x: 36, y: 730, size: 18 });
const sample = {
  name: "report.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from(await doc.save()),
};
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
server.listen(4593, "127.0.0.1");
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4593",
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36",
  });
  const errors = [],
    external = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (
      (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== "127.0.0.1") ||
      r.method() !== "GET"
    )
      external.push(r.url());
  });
  p.setDefaultTimeout(12000);
  async function open(path, f = sample) {
    await p.goto("/" + path + "/");
    await p.waitForSelector("form [type=submit]:enabled");
    await p.locator("input[type=file]").first().setInputFiles(f);
    await p.waitForSelector("form [type=submit]:enabled");
  }
  async function run(negative = false) {
    await p.click("form [type=submit]");
    await p.waitForSelector("form [type=submit]:enabled");
    const a = p.locator("#results a[download],#download[href]").first();
    if (negative) {
      assert.equal(await a.count(), 0);
      return;
    }
    assert(await a.count(), await p.locator("#diagnosis,#status").innerText());
    const [dl] = await Promise.all([p.waitForEvent("download"), a.click()]);
    const data = fs.readFileSync(await dl.path());
    if (process.env.QA_DIR)
      fs.writeFileSync(process.env.QA_DIR + "/" + dl.suggestedFilename(), data);
    return data;
  }
  await open("edit-pdf");
  await p.locator("#workbench summary").filter({hasText:"Replace"}).click();
  const change = p.getByLabel("Original · Original heading", { exact: true });
  await change.fill("This would overlap the neighboring text");
  await run(true);
  assert.match(await p.innerText("#diagnosis"), /Width/);
  await change.fill("New heading");
  const updated = await PDFDocument.load(await run());
  assert.equal(updated.getPageCount(), 3);
  const raw = updated.context
    .enumerateIndirectObjects()
    .filter(([, obj]) => obj instanceof PDFRawStream)
    .map(([, obj]) =>
      Buffer.from(decodePDFRawStream(obj).decode()).toString("latin1"),
    )
    .join("\n")
    .toLowerCase();
  for (const [t, expected] of [
    ["Original heading", false],
    ["New heading", true],
    ["Last page", true],
  ])
    assert.equal(raw.includes(Buffer.from(t).toString("hex")), expected, t);
  console.log(
    "Text replacement, width rejection, old stream removal and other pages verified",
  );
  for (const id of [
    "en/pdf-marksheet-to-word",
    "office-export",
    "en/pdf-to-docx-no-email",
  ]) {
    await open(id);
    if (id === "office-export")
      await p.locator("#workbench select").first().selectOption("docx");
    const xml = strFromU8(unzipSync(await run())["word/document.xml"]);
    assert(xml.includes("Last page") && xml.includes("Original heading"));
    assert.equal((xml.match(/<w:pageBreakBefore\b/g) || []).length, 2);
    if (!id.includes("no-email")) {
      assert.equal((xml.match(/<w:tr>/g) || []).length, 4);
      assert.equal((xml.match(/<w:tc>/g) || []).length, 12);
      const actual = Array.from(
        xml.matchAll(/<w:tc>(.*?)<\/w:tc>/gs),
        (m) => m[1].match(/<w:t[^>]*?>([^<]*)<\/w:t>/)?.[1],
      );
      assert.deepEqual(actual, grid.flat());
    }
    console.log(id, "DOCX structure and page boundaries passed");
  }
  const formDoc = await PDFDocument.create(),
    page = formDoc.addPage([450, 600]),
    form = formDoc.getForm();
  form
    .createTextField("Candidate")
    .addToPage(page, { x: 28, y: 480, width: 240, height: 24 });
  form
    .createCheckBox("Review complete")
    .addToPage(page, { x: 28, y: 420, width: 20, height: 20 });
  await open("edit-pdf", {
    ...sample,
    buffer: Buffer.from(await formDoc.save()),
  });
  assert.match(await p.locator("#workbench").innerText(), /Candidate/);
  await p.getByLabel("Candidate").fill("Sample User");
  await p.getByLabel("Review complete").check();
  const saved = (await PDFDocument.load(await run())).getForm();
  assert.equal(saved.getTextField("Candidate").getText(), "Sample User");
  assert(saved.getCheckBox("Review complete").isChecked());
  console.log("Reopened filled text and checkbox fields");
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
} finally {
  await b.close();
  server.close();
}
