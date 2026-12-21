import assert from "node:assert/strict";
import fs from "node:fs";
import { PDFDocument } from "pdf-lib";
import { unzipSync, strFromU8 } from "fflate";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { server } from "./server.js";
import { uploadRule } from "./upload-rules.js";
for (const message of [
  "min 200 KB",
  "PDF must exceed 200 KB",
  "PDF must be 200 KB exactly",
  "max 2,000 KB",
  "1,500.5 KB",
  "20 to 50 KB minimum",
  "2 MB or 1 MB",
  "1 MiB",
  "100-200 KB",
])
  assert(!uploadRule(message, "pdf"), message);
for (const message of [
  "PNG 300x300 px",
  "Photo 300x300 px, 0 KB",
  "photo 4x5 cm",
  "image 5000x5000 px",
])
  assert(!uploadRule(message, "photo"), message);
for (const message of [
  "PDF below 0.2 MB",
  "file exceeds 200 KB",
  "PDF must not exceed 200 KB",
  "200 KB maximum",
])
  assert.equal(uploadRule(message, "pdf")?.kb, 200, message);
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
server.listen(4732, "127.0.0.1");
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4732",
    viewport: { width: 360, height: 780 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(60000);
  const go = async (slug) => {
    await p.goto("/" + slug + "/");
    await p.waitForSelector("form [type=submit]:enabled");
  };
  const file = async (f) => {
    await p.locator("input[type=file]").first().setInputFiles(f);
    await p.waitForSelector("form [type=submit]:enabled");
  };
  const run = async () => {
    await p.click("form [type=submit]");
    await p.waitForSelector("form [type=submit]:enabled");
  };
  const download = async () => {
    await run();
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      p.locator("#download[href],#results a[download]").first().click(),
    ]);
    return fs.readFileSync(await dl.path());
  };
  await go("upload-error-fixer");
  await p.fill("textarea", "PDF below 0,2 MB");
  await p.locator("form select").selectOption("pdf");
  await run();
  assert.equal(await p.locator("#results a").count(), 0);
  await p.locator("#results button").filter({ hasText: "200 KB" }).click();
  await p.click("#results a");
  await p.waitForSelector("form [type=submit]:enabled");
  assert.equal(await p.getByLabel("Target KB").inputValue(), "200");
  assert.equal(await p.locator("form select").inputValue(), "exact");
  const bad = {
    name: "bad.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\nnot a readable file"),
  };
  await go("edit-pdf");
  await file(bad);
  assert.match(await p.innerText("#diagnosis"), /readable PDF/);
  await go("pdf-page-manager");
  await file(Array(11).fill(bad));
  assert.match(await p.innerText("#diagnosis"), /10 files/);
  const doc = await PDFDocument.create();
  const data = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 600;
    const g = c.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, 800, 600);
    g.fillStyle = "black";
    g.font = "50px Arial";
    g.fillText("Exam score 92", 80, 220);
    return c.toDataURL();
  });
  const page = doc.addPage([600, 780]);
  page.drawText("Header 2026", { x: 20, y: 735, size: 12 });
  page.drawImage(await doc.embedPng(data), {
    x: 20,
    y: 150,
    width: 550,
    height: 412,
  });
  const f = {
    ...bad,
    name: "mixed.pdf",
    buffer: Buffer.from(await doc.save()),
  };
  for (const slug of [
    "office-export",
    "en/scanned-pdf-to-word-free",
    "searchable-pdf",
  ]) {
    await go(slug);
    await file(f);
    if (slug === "office-export")
      await p.locator("form select").first().selectOption("docx");
    const output = await download();
    let text;
    if (slug === "searchable-pdf") {
      await go("office-export");
      await file({ ...f, buffer: output });
      const Excel = (await import("exceljs")).default,
        workbook = new Excel.Workbook();
      await workbook.xlsx.load(await download());
      text = workbook.worksheets[0].getSheetValues().flat().join(" ");
    } else
      text = strFromU8(unzipSync(output)["word/document.xml"]).replace(
        /<[^>]+>/g,
        " ",
      );
    for (const phrase of [/Header\s*2026/gi, /Exam\s*score\s*92/gi])
      assert.equal(text.match(phrase)?.length, 1, slug + " " + text);
    if (slug !== "searchable-pdf") {
      await p.click(".proof20 summary");
      await p.waitForSelector(".proofImage canvas");
      assert.match(await p.innerText(".proofNav strong"), /confidence.*\d+%/i);
      const edit = p.locator(".proofEditor textarea");
      await edit.fill((await edit.inputValue()).replace("92", "97"));
      const link = p.locator("#download[href],#results a[download][href]").first();
      assert.equal(await link.count(), 0);
      await p.click(".proof20 button");
      const [saved] = await Promise.all([p.waitForEvent("download"), link.click()]);
      const xml = strFromU8(unzipSync(fs.readFileSync(await saved.path()))["word/document.xml"]);
      const proof = xml.replace(/<[^>]+>/g," ");
      assert.match(proof, /Exam\s*score\s*97/i);
      assert.doesNotMatch(proof, /Exam\s*score\s*92/i);
      assert.equal(proof.match(/Header\s*2026/gi)?.length, 1);
      console.log(slug, "OCR confidence, correction and saved Word content verified");
    }
    console.log(slug, "native heading and scanned score each present once");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  server.close();
}
