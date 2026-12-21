import fs from "node:fs";
import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium, firefox, webkit } from "playwright-core";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { PNG } from "pngjs";
const doc = await PDFDocument.create();
doc.addPage([360, 600]).drawText("Readable heading", { x: 12, y: 440 });
doc.addPage([600, 400]);
const pdf = {
  name: "check.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from(await doc.save()),
};
const pic = {
  name: "test.png",
  mimeType: "image/png",
  buffer: PNG.sync.write(new PNG({ width: 270, height: 330 })),
};
const engine = process.argv[2] || "chromium";
const index = ["chromium", "firefox", "webkit"].indexOf(engine);
const port = 4277 + index;
server.listen(port, "127.0.0.1");
const b = await [chromium, firefox, webkit][index].launch(
  index ? {} : { args: c.args, executablePath: await c.executablePath() },
);
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:" + port,
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    locale: "ja-JP",
  });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  const go = async (id, f = pdf) => {
    await p.goto("/" + id + "/");
    await p.waitForSelector("#workbench [type=submit]:enabled");
    if (f)
      await p.locator("#workbench input[type=file]").first().setInputFiles(f);
  };
  const run = async (ext = "pdf", pages = 2) => {
    const submit = p.locator("#workbench [type=submit]");
    await submit.click();
    await p.waitForSelector("#workbench [type=submit]:enabled", {
      timeout: 90000,
    });
    if (!ext) return;
    const a = p.locator('#results a[download$=".' + ext + '"]').first();
    assert(
      await a.count(),
      p.url() + " " + (await p.locator("#diagnosis").innerText()) + errors,
    );
    const [dl] = await Promise.all([p.waitForEvent("download"), a.click()]);
    const buf = fs.readFileSync(await dl.path());
    if (ext === "pdf")
      assert.equal((await PDFDocument.load(buf)).getPageCount(), pages);
    console.log(engine, p.url(), buf.length);
    return buf;
  };
  await go("compress-pdf");
  await run();
  assert.equal(await p.locator("#results canvas").count(), 2);
  const pageNumber = p.locator("#results input[type=number]").first();
  for (const n of [2, 1, 2]) {
    await pageNumber.fill(String(n));
    await pageNumber.press("Tab");
  }
  await p.waitForFunction(() => {
    const panels = [...document.querySelectorAll("#results canvas")];
    return panels.length === 2 && panels.every(c => c.width > c.height);
  });
  for (const ext of ["jpg", "png"]) {
    await p.goto("/pdf-to-" + ext + "/");
    await p.setInputFiles("#pick", pdf);
    const range = p.locator("input[name=range]");
    await p.waitForSelector("form [type=submit]:enabled");
    await range.fill("2-1");
    await p.click("form [type=submit]");
    await p.getByText("Enter one page number or a range such as 2-4,7.", {exact:true}).waitFor();
    assert.equal(await p.locator("#download[href]").count(), 0);
    await range.fill("2");
    await p.click("form [type=submit]");
    await p.waitForSelector("#download[href]");
  }
  await go("pdf-page-manager");
  await p.getByLabel("Page order").fill("2,1");
  const sorted = await PDFDocument.load(await run());
  assert.equal(sorted.getPage(0).getWidth(), 600);
  await p.getByLabel("Separate files").check();
  const split = (await import("fflate")).unzipSync(await run("zip"));
  for (const [i, entry] of Object.values(split).entries()) {
    const single = await PDFDocument.load(entry);
    assert.equal(single.getPageCount(), 1);
    assert.equal(single.getPage(0).getWidth(), [600, 360][i]);
  }
  await go("upload-ready");
  assert((await run()).length < 200000);
  await p.getByLabel("Page order").fill("2");
  const second = await PDFDocument.load(await run("pdf", 1));
  assert.equal(second.getPage(0).getWidth(), 600);
  await go("upload-error-fixer", null);
  await p.locator("#workbench textarea").fill("Under 200 KB");
  await p.locator("#workbench select").selectOption("pdf");
  await run(null);
  assert.match(await p.locator("#results a").getAttribute("href"), /kb=200/);
  await go("edit-pdf");
  await p.getByLabel("Note", { exact: true }).fill("Confirmed");
  await p.locator("canvas.draw15").click();
  await p.getByRole("button", { name: "Undo", exact: true }).click();
  await p.getByRole("button", { name: "Redo", exact: true }).click();
  await run();
  await go("repair-pdf");
  await run();
  await go("scan-to-pdf", [pic, pic]);
  await run();
  await go("office-export");
  await run("xlsx");
  await p.locator("#workbench select").first().selectOption("pptx");
  await run("pptx");
  await p.locator("#workbench select").first().selectOption("docx");
  await run("docx");
  const scan = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 850;
    c.height = 480;
    const g = c.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, 850, 480);
    g.fillStyle = "black";
    g.font = "64px Arial";
    g.fillText("Hello World 123", 65, 218);
    return c.toDataURL();
  });
  const mixed = await PDFDocument.load(pdf.buffer);
  mixed.getPage(1).drawImage(await mixed.embedPng(scan), {
    x: 0,
    y: 0,
    width: 600,
    height: 360,
  });
  await go("searchable-pdf", {
    ...pdf,
    buffer: Buffer.from(await mixed.save()),
  });
  const recognized = await run();
  await go("office-export", { ...pdf, buffer: recognized });
  const sheet = await run("xlsx");
  const workbook = new (await import("exceljs")).default.Workbook();
  await workbook.xlsx.load(sheet);
  assert.match(
    workbook.worksheets[1].getSheetValues().flat().join(" "),
    /Hello/i,
  );
  await go("batch-images", [pic, pic]);
  await p.getByLabel("Width", { exact: true }).fill("135");
  const zip = await run("zip");
  const { unzipSync } = await import("fflate");
  assert.equal(
    PNG.sync.read(Buffer.from(unzipSync(zip)["image-01.png"])).width,
    135,
  );
  await p.locator("#workbench select").first().selectOption("avif");
  const avif =
    engine === "firefox"
      ? unzipSync(await run("avif.zip"))["image-01.avif"]
      : await run("avif");
  assert.equal(Buffer.from(avif).toString("ascii", 4, 12), "ftypavif");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  server.close();
}
