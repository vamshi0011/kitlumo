import {languages} from "./search-pages.js";
import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { unzipSync, strFromU8 } from "fflate";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
server.listen(4182, "127.0.0.1");
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4182",
    viewport: { width: 360, height: 800 },
  });
  p.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("Warning"))
      console.log(m.text().slice(0, 200));
  });
  p.on("pageerror", (e) => console.log(e.message));
  p.on("requestfailed", (r) => console.log("fail", r.url().slice(0, 75)));
  await p.goto("/");
  await p.fill("#search", "pdf to word");
  assert((await p.locator("#pdf-tools a:visible").count()) >= 3);
  await p.fill("#search", "");
  const paths = await p
    .locator("#pdf-tools a")
    .evaluateAll((as) => as.map((a) => a.pathname));
  assert.equal(paths.length, 8);
  const d = await PDFDocument.create();
  let page = d.addPage([600, 780]);
  page.drawText("EXAM RESULTS 2026", { x: 60, y: 680, size: 35 });
  page.drawText("Maths", { x: 60, y: 600 });
  page.drawText("95", { x: 320, y: 600 });
  const sample = {
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await d.save()),
  };
  const scan = await PDFDocument.create();
  const data = await p.evaluate(() => {
    let a = document.createElement("canvas");
    a.width = 1100;
    a.height = 1300;
    let ctx = a.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 1100, 1300);
    ctx.fillStyle = "#000";
    ctx.font = "bold 72px Arial";
    ctx.fillText("EXAM RESULTS", 120, 220);
    ctx.fillText("English 95", 120, 350);
    return a.toDataURL();
  });
  const image = await scan.embedPng(data);
  scan.addPage([550, 650]).drawImage(image, { width: 550, height: 650 });
  scan.attach(
    new Uint8Array(240000).map((_, i) => Math.random() * 256),
    "padding.bin",
  );
  const photo = { ...sample, buffer: Buffer.from(await scan.save()) };
  assert(photo.buffer.length > 200000);
  for (let i = 0; i < 8; i++) {
    await p.goto(paths[i]);
    await p.setInputFiles(
      "#pick",
      i === 2 ? [sample, photo] : [0, 1, 6].includes(i) ? photo : sample,
    );
    if(i<2)await p.check("#imageConsent");
    await p.click("[type=submit]");
    await p.waitForSelector("#stop", { state: "hidden", timeout: 75000 });
    assert(
      await p.isVisible("#download"),
      paths[i] + " " + (await p.innerText("#status")),
    );
    const [f] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#download"),
    ]);
    const out = readFileSync(await f.path());
    if (i < 3) {
      const result = await PDFDocument.load(out);
      assert.equal(result.getPageCount(), i === 2 ? 2 : 1);
      if (i < 2) assert(out.length < (i + 1) * 100000);
    } else {
      const zip = unzipSync(out),
        xml = strFromU8(zip["word/document.xml"]);
      if (i === 4)
        assert(
          Object.keys(zip).some(
            (k) => k.includes("media/") && k.endsWith("jpg"),
          ),
        );
      else assert(xml.includes("EXAM") && xml.includes("95"), xml.slice(-600));
      if (i === 3) assert(xml.includes("w:tab"));
    }
    console.log("Verified", i, out.length);
  }
  for (const path of paths)
    for (const lang of languages.map(l=>l.lang)) {
      const res = await p.goto(path.replace("/en/", "/" + lang + "/"));
      assert.equal(res.status(), 200);
      assert.equal(await p.locator("html").getAttribute("lang"), lang);
      assert.equal(await p.locator(".langs a").count(), 20);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        p.url(),
      );
    }
  console.log("All 160 localized pages passed");
} finally {
  await b.close();
  server.close();
}
