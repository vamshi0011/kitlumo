import fs from "node:fs";
import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium, firefox, webkit } from "playwright-core";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { PNG } from "pngjs";
import { languages, codes } from "./search-pages.js";
import { world } from "./nine-pages.js";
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
const port = 4255 + index;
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
  p.on("pageerror", (e) => errors.push(e.message));
  async function go(route) {
    await p.goto("/" + route + "/");
    await p.waitForSelector("#nineForm button");
    console.log(engine, route);
  }
  async function submit() {
    await p.click("#nineForm [type=submit]");
    await p.waitForFunction(() => !document.querySelector("#nineForm").inert);
    return p.innerText("#nOut [role=status]");
  }
  await p.goto("/");
  assert.equal(await p.locator(".language a[hreflang]").count(), 20);
  await p.click(".nFast .localHint");
  assert.equal(await p.getAttribute("html", "lang"), "ja");
  await p.goto("/ja/image-to-text/");
  assert.equal(await p.inputValue("[name=lang]"), "jpn");
  assert.equal(await p.locator("[name=lang] option").count(), 20);
  for (const { id } of world) {
    await go(id);
    if (id.endsWith("-passport-photo")) {
      await p.setInputFiles("input[type=file]", pic);
      assert.match(await submit(), /270 × 330/);
      assert.equal(await p.locator(".nPreview canvas").count(), 1);
    } else if (id === "regional-formats") {
      await p.fill("[name=amount]", "1234,5");
      await p.selectOption("[name=region]", "de-DE");
      assert.match(await submit(), /1\.234,5/);
    } else if (id === "metric-imperial") {
      await p.fill("[name=amount]", "0");
      await p.selectOption("[name=pair]", "8");
      assert.match(await submit(), /32 °F/);
    } else if (id === "credit-gpa") {
      for (const [key, v] of Object.entries({
        grade0: 4,
        grade1: 3,
        weight0: 3,
        weight1: 1,
      }))
        await p.fill("[name=" + key + "]", String(v));
      assert.match(await submit(), /3.75/);
    } else {
      await p.setInputFiles(
        "input[type=file]",
        id === "canada-document-check" ? [pic, pdf] : pdf,
      );
      if (id === "pdf-paper-size") {
        await p.selectOption("[name=paper]", "letter");
        await submit();
        const [save] = await Promise.all([
          p.waitForEvent("download"),
          p.click("#download"),
        ]);
        const result = await PDFDocument.load(
          fs.readFileSync(await save.path()),
        );
        assert.deepEqual(
          result.getPages().map((x) => x.getWidth()),
          [612, 792],
        );
      } else {
        await p.fill("[name=cap]", "100");
        assert.match(
          await submit(),
          id === "uk-cv-check" ? /Selectable text/ : /Total size/,
        );
      }
    }
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      id,
    );
  }
  if (index === 0) {
    for (let i = 0; i < languages.length; i++) {
      const path = languages[i].lang;
      await p.goto("/" + path + "/scanned-pdf-to-word-free/");
      assert.equal(await p.inputValue("#language"), codes[i]);
      assert.equal(await p.locator("#language option").count(), 20);
      assert(fs.statSync("dist/" + codes[i] + ".traineddata.gz").size > 50000);
    }
  }
  assert.deepEqual(errors, []);
  console.log(engine, "V10 passed");
} finally {
  await b.close();
  server.close();
}
