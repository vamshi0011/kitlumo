import {lab} from "./lab-pages.js";
import { studio } from "./studio-pages.js";
import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { PNG } from "pngjs";
import jpeg from "jpeg-js";
import jsqr from "jsqr";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { catalog } from "./catalog.js";
server.listen(4174, "127.0.0.1");
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4174",
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(5000);
  let errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  async function audit() {
    if (!(await p.evaluate(() => !!window.axe)))
      await p.evaluate(
        readFileSync("node_modules/axe-core/axe.min.js", "utf8"),
      );
    const v = await p.evaluate(async () =>
      (
        await axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
        })
      ).violations.map((x) => [x.id, x.nodes.map((n) => n.target)]),
    );
    if (v.length) errors.push(JSON.stringify(v));
  }
  async function fit() {
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      p.url(),
    );
  }
  await p.goto("/");
  await fit();
  await audit();
  await p.selectOption("#order", { index: 1 });
  assert.equal(
    await p.locator("article h3").first().textContent(),
    "Age Calculator",
  );
  await p.selectOption("#order", { index: 0 });
  await p.click("[data-filter=PDF]");
  assert.equal(
    await p.locator("article:visible").count(),
    6 + lab.filter(t=>t.group==="PDF").length + studio.filter((t) => t.group === "PDF").length,
  );
  await p.click("[data-save=merge-pdf]");
  await p.click("#savedLink");
  assert.equal(await p.locator("article:visible").count(), 1);
  await p.click("#all");
  await p.fill("#search", "json");
  assert.equal(await p.locator("article:visible").count(), 1);
  await p.click("#theme");
  await p.setViewportSize({ width: 1440, height: 900 });
  await fit();
  await audit();
  await p.click("#theme");
  for (const path of [
    "guides",
    "submission-packet",
    "photo-limits",
    "compare-offers",
    "text-in-links",
    "privacy",
    "terms",
    "about",
    "contact",
  ]) {
    await p.setViewportSize({ width: 360, height: 780 });
    await p.goto("/" + path + "/");
    await fit();
    if (["guides", "photo-limits", "contact"].includes(path)) await audit();
    await p.setViewportSize({ width: 1400, height: 900 });
    await fit();
  }
  let pdf = await PDFDocument.create();
  pdf.addPage([100, 120]);
  pdf.addPage([200, 220]);
  const first = {
    name: "one.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  };
  pdf.addPage([300, 320]);
  const second = {
    ...first,
    name: "two.pdf",
    buffer: Buffer.from(await pdf.save()),
  };
  let pic = new PNG({ width: 200, height: 120 });
  pic.data.fill(255);
  const image = {
    name: "test.png",
    mimeType: "image/png",
    buffer: PNG.sync.write(pic),
  };
  for (const t of catalog) {
    await p.setViewportSize({ width: 375, height: 812 });
    await p.goto("/" + t.id + "/");
    await fit();
    const items = p.locator(".lesson details");
    assert.equal(await items.count(), 5);
    await items.first().locator("summary").press("Enter");
    assert(await items.first().locator("p").isVisible());
    await fit();
    await items.first().locator("summary").press("Enter");
    if (t.id === "merge-pdf") {
      await p.setInputFiles("#f0", [first, second]);
      await p.click("#files button:enabled");
    }
    if (t.id === "extract-pdf") {
      await p.setInputFiles("#f0", second);
      await p.fill("#f1", "3,1");
    }
    if (t.group === "Images") {
      await p.setInputFiles("#f0", image);
      if (t.id === "resize-image") await p.fill("#f1", "100");
    }
    if (t.fields[0][1] === "area")
      await p.fill(
        "#f0",
        t.id === "json-formatter" ? '{"n":9007199254740993}' : "Hello Kitlumo",
      );
    if (t.id === "age-calculator") await p.fill("#f0", "2000-01-01");
    await p.click("[type=submit]");
    await p.waitForFunction(
      () =>
        !document.querySelector("form").hasAttribute("aria-busy") &&
        !document.querySelector("#result").hidden,
    );
    let text = await p.innerText("pre");
    assert(
      text.length && !(await p.locator("#result.error").count()),
      t.id + ": " + text,
    );
    if (t.id === "json-formatter") assert(text.includes("9007199254740993"));
    if (t.id === "discount-calculator") {
      await p.fill("#f1", "150");
      await p.click("[type=submit]");
      await p.waitForSelector(".error");
    }
    if (["PDF", "Images"].includes(t.group) || t.id === "qr-code") {
      const [d] = await Promise.all([
        p.waitForEvent("download"),
        p.click("#download"),
      ]);
      const data = readFileSync(await d.path());
      if (t.group === "PDF")
        assert.deepEqual(
          (await PDFDocument.load(data))
            .getPages()
            .map((page) => page.getWidth()),
          t.id === "merge-pdf" ? [100, 200, 300, 100, 200] : [300, 100],
        );
      else if (t.id === "compress-image")
        assert.equal(jpeg.decode(data).width, 200);
      else {
        let { width, height, data: raw } = PNG.sync.read(data);
        if (t.id === "qr-code")
          assert.equal(jsqr(raw, width, height).data, "Hello Kitlumo");
        else assert.deepEqual([width, height], [100, 60]);
      }
    }
    await fit();
    if (["merge-pdf", "percentage-calculator", "json-formatter"].includes(t.id))
      await audit();
    await p.setViewportSize({ width: 1360, height: 860 });
    await fit();
    await p.click("[type=reset]");
    assert(await p.isHidden("#result"));
    console.log("PASS", t.id);
  }
  for (const id of ["extract-pdf", "compress-image"]) {
    await p.goto("/" + id + "/");
    await p.setInputFiles("#f0", {
      name: id === "extract-pdf" ? "broken.pdf" : "broken.png",
      mimeType: id === "extract-pdf" ? "application/pdf" : "image/png",
      buffer: Buffer.from("invalid"),
    });
    await p.click("[type=submit]");
    await p.waitForSelector("#result.error");
    assert(await p.isHidden("#download"));
  }
  assert.deepEqual(errors, []);
  console.log("Corrupt file checks and sampled accessibility scans passed");
} finally {
  await b.close();
  server.close();
}
