import fs from "node:fs";
import assert from "node:assert/strict";
import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { unzipSync, strFromU8 } from "fflate";
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
server.listen(4774, "127.0.0.1");
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4774",
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      !r.url().startsWith("http://127.0.0.1:4774/")
    )
      errors.push(r.url());
  });
  p.setDefaultTimeout(90000);
  await p.goto("/");
  await p.click('.nNav a[href$="#search"]');
  assert(await p.evaluate(() => document.activeElement.id === "search"));
  await p.fill("#search", "pdf to csv");
  await p.locator('[data-id="office-export"]:visible').first().waitFor();
  await p.goto("/office-export/");
  const run = p.locator("#workbench [type=submit]");
  const select = p.locator("#workbench select").first();
  const links = p.locator("#results a[download]");
  async function file(lines) {
    const pdf = await PDFDocument.create();
    for (const t of lines)
      pdf.addPage([360, 400]).drawText(t, { x: 20, y: 360, size: 15 });
    await p
      .locator("#workbench input[type=file]")
      .first()
      .setInputFiles({
        name: "example.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from(await pdf.save()),
      });
  }
  async function processFile(mode) {
    await select.selectOption(mode);
    assert.equal(await links.count(), 0);
    await run.click();
    await p.waitForSelector("#workbench [type=submit]:enabled", {
      timeout: 60000,
    });
  }
  async function output(mode, ext = mode) {
    await processFile(mode);
    assert.equal(
      await links.count(),
      1,
      (await p.locator("#workbench").innerText()) + errors,
    );
    await p.waitForSelector(".klNext:visible");
    assert(await p.locator(".exportSample").isVisible());
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const [d] = await Promise.all([p.waitForEvent("download"), links.click()]);
    assert(d.suggestedFilename().endsWith("." + ext));
    return fs.readFileSync(await d.path());
  }
  await p.waitForSelector("#workbench [type=submit]:enabled");
  await file(["=1+2", 'Second, "page" & <end>']);
  for (const mode of ["odt", "epub"]) {
    const parts = unzipSync(await output(mode));
    assert.equal(Object.keys(parts)[0], "mimetype");
    assert.equal(
      strFromU8(parts.mimetype),
      mode === "odt"
        ? "application/vnd.oasis.opendocument.text"
        : "application/epub+zip",
    );
    const body = strFromU8(
      parts[mode === "odt" ? "content.xml" : "content.xhtml"],
    );
    assert.match(body, /Second, "page" &amp; &lt;end&gt;/);
    assert.match(body, /=1\+2/);
    for (const [k, v] of Object.entries(parts))
      if (k !== "mimetype")
        assert(
          await p.evaluate(
            (x) =>
              !new DOMParser()
                .parseFromString(x, "application/xml")
                .querySelector("parsererror"),
            strFromU8(v),
          ),
        );
  }
  const csv = unzipSync(await output("csv", "zip"));
  assert.match(strFromU8(csv["page-01.csv"]), /"'=1\+2"/);
  assert.match(strFromU8(csv["page-02.csv"]), /""page""/);
  assert.match((await output("rtf")).toString(), /\\page\nSecond/);
  const svg = unzipSync(await output("svg", "zip"));
  assert.equal(Object.keys(svg).length, 2);
  for (const data of Object.values(svg))
    assert(
      await p.evaluate(async (s) => {
        const img = new Image();
        img.src = URL.createObjectURL(new Blob([s], { type: "image/svg+xml" }));
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const values = ctx.getImageData(0, 0, img.width, img.height).data;
        return values.some(
          (v, i) => i % 4 === 0 && v < 128 && values[i + 3] > 128,
        );
      }, strFromU8(data)),
    );
  assert.equal(await p.locator("#klPrepared b").innerText(), "5");
  assert(await p.locator("#klClicks").isHidden());
  await p.evaluate(() =>
    localStorage.setItem("kitlumo-optional-history", "yes"),
  );
  await file(["Plain text"]);
  assert.match((await output("csv")).toString(), /Plain text/);
  assert.equal(await p.locator("#klClicks b").innerText(), "1");
  assert.match((await output("svg")).toString(), /data:image\/png/);
  await file([""]);
  await processFile("odt");
  assert.equal(await links.count(), 0);
  assert.match(await p.locator("#workbench").innerText(), /OCR/);
  assert(await p.locator(".klNext").isHidden());
  assert.deepEqual(errors, []);
  console.log(
    "Mobile search, Office downloads, XML, SVG decoding, scan errors and local counters passed",
  );
} finally {
  await b.close();
  server.close();
}
