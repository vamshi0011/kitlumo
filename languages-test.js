import {lab} from "./lab-pages.js";
import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { catalog } from "./catalog.js";
import { languages } from "./search-pages.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PDFDocument } from "pdf-lib";
import { PNG } from "pngjs";
const doc = await PDFDocument.create();
doc.addPage();
const sample = {
  name: "one.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from(await doc.save()),
};
const pic = {
  name: "pic.png",
  mimeType: "image/png",
  buffer: PNG.sync.write(new PNG({ width: 40, height: 30 })),
};
const all = [
  "/",
  ...fs
    .readdirSync("dist", { withFileTypes: true })
    .filter(
      (d) =>
        d.isDirectory() &&
        fs.existsSync("dist/" + d.name + "/index.html") &&
        d.name.length > 2,
    )
    .map((d) => "/" + d.name + "/"),
];
assert.equal(all.length,105+lab.length);
server.listen(4185, "127.0.0.1");
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
try {
  const errors = [];
  const context = await b.newContext({
    viewport: { width: 360, height: 860 },
    baseURL: "http://127.0.0.1:4185",
  });
  async function subset(offset) {
    const p = await context.newPage();
    p.setDefaultTimeout(15000);

    p.on("pageerror", (err) => errors.push(err.message));
    for (const { lang } of languages
      .slice(1)
      .filter((_, i) => i % 3 === offset)) {
      const prefix = "/" + lang;
      for (const path of all) {
        const resp = await p.goto(prefix + path, {
          waitUntil: "domcontentloaded",
        });
        assert.equal(resp.status(), 200);
        const stats = await p.evaluate(() => [
          document.documentElement.lang,
          document.querySelectorAll(".language a").length,
          document.querySelectorAll(".lesson details").length,
          document.documentElement.scrollWidth,
        ]);
        assert.equal(stats[0], lang);
        assert.equal(stats[1], 20);
        if (stats[3] > 360) errors.push([lang, path, stats[3]]);
        const t = catalog.find((t) => path === "/" + t.id + "/");
        if (!t) continue;
        assert.equal(stats[2], 5);
        if (t.group === "PDF")
          await p.setInputFiles(
            "#f0",
            t.id === "merge-pdf" ? [sample, sample] : sample,
          );
        if (t.group === "Images") await p.setInputFiles("#f0", pic);
        if (t.fields[0][1] === "area")
          await p.fill(
            "#f0",
            t.id === "json-formatter" ? '{"test":123}' : "Kitlumo test",
          );
        if (t.id === "age-calculator") await p.fill("#f0", "2000-01-01");
        if (t.id === "percentage-calculator") await p.fill("#f1", "12,5");
        await p.click("[type=submit]");
        await p.waitForFunction(
          () =>
            !document.querySelector("form").hasAttribute("aria-busy") &&
            !document.querySelector("#result").hidden,
        );
        assert.equal(
          await p.locator("#result.error").count(),
          0,
          p.url() + " " + (await p.innerText("pre")),
        );
        if (t.id === "percentage-calculator")
          assert.equal(await p.innerText("pre"), "25");
        if (t.id === "word-counter")
          assert(!/ words /.test(await p.innerText("pre")));
      }
      console.log("Checked", lang, errors.length);
    }
    await p.close();
  }
  await Promise.all([0, 1, 2].map(subset));
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  server.close();
}
