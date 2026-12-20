import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { PNG } from "pngjs";
import { Document, Paragraph, Packer } from "docx";
import { studio } from "./studio-pages.js";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
import fs from "node:fs";
server.listen(4192, "127.0.0.1");
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4192",
    viewport: { width: 360, height: 810 },
  });
  p.setDefaultTimeout(30000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 180));
  });
  const d = await PDFDocument.create();
  for (const width of [300, 400])
    d.addPage([width, 500]).drawText("Kitlumo test", {
      x: 30,
      y: 330,
      size: 26,
    });
  const pdf = {
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await d.save()),
  };
  const doc = {
    name: "test.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: await Packer.toBuffer(
      new Document({
        sections: [{ children: [new Paragraph("Hello World")] }],
      }),
    ),
  };
  const png = new PNG({ width: 112, height: 88 });
  png.data.fill(255);
  for (let j = 0; j < 700; j++) png.data[4 * (j + 600)] = 45;
  const img = {
    name: "test.png",
    mimeType: "image/png",
    buffer: PNG.sync.write(png),
  };
  const ocr = {
    ...img,
    buffer: await p
      .evaluate(async () => {
        const c = document.createElement("canvas");
        c.width = 720;
        c.height = 190;
        const g = c.getContext("2d");
        g.fillStyle = "white";
        g.fillRect(0, 0, 720, 190);
        g.fillStyle = "black";
        g.font = "bold 70px Arial";
        g.fillText("KITLUMO 2026", 45, 115);
        return c.toDataURL().split(",")[1];
      })
      .then((data) => Buffer.from(data, "base64")),
  };
  for (const { id, op, values } of studio) {
    if (process.env.SKIP && process.env.SKIP.split(",").includes(op)) continue;
    if (process.env.ONLY && !process.env.ONLY.split(",").includes(op)) continue;
    await p.goto("/" + id + "/");
    const kind = await p.getAttribute("form", "data-kind");
    await p.setInputFiles(
      "#pick",
      kind === "docx"
        ? doc
        : kind === "pdf"
          ? pdf
          : op === "ocr"
            ? ocr
            : (await p.locator("#pick").evaluate((e) => e.multiple))
              ? [img, img]
              : img,
    );
    await p
      .waitForFunction(
        () => !document.querySelector("[type=submit]").disabled,
        {},
        { timeout: 8000 },
      )
      .catch(async () => {
        throw Error(id + " " + (await p.innerText("#status")));
      });
    if (op === "order") await p.fill("[name=order]", "2,1,2");
    await p.click("[type=submit]");
    await p.waitForFunction(
      () => !document.querySelector("[type=submit]").disabled,
    );
    assert(
      await p.isVisible("#download"),
      id + " " + (await p.innerText("#status")),
    );
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      id + " overflow",
    );
    const file = await Promise.all([
      p.waitForEvent("download"),
      p.click("#download"),
    ]).then((a) => a[0]);
    const buf = fs.readFileSync(await file.path()),
      ext = file.suggestedFilename().split(".").at(-1);
    assert(buf.length > 0);
    if (ext === "pdf") {
      const out = await PDFDocument.load(buf);
      assert.equal(
        out.getPageCount(),
        op === "order" ? 3 : ["word", "sheet"].includes(op) ? 1 : 2,
        id,
      );
      if (op === "rotate") assert.equal(out.getPage(0).getRotation().angle, 90);
      if (["order", "reverse"].includes(op))
        assert.equal(out.getPage(0).getWidth(), 400);
    }
    if (op === "split") {
      const docs = Object.values(unzipSync(buf));
      for (const [index, bytes] of docs.entries()) {
        const piece = await PDFDocument.load(bytes);
        assert.equal(piece.getPageCount(), 1);
        assert.equal(piece.getPage(0).getWidth(), [300, 400][index]);
        assert(piece.getPage(0).node.Contents());
      }
    }
    if (op === "ocr") assert(buf.toString().includes("2026"));
    if (ext === "zip") assert.equal(Object.keys(unzipSync(buf)).length, 2);
    if (op === "ai") assert.equal(PNG.sync.read(buf).width, 224);
    if (ext === "jpg" && values[0])
      assert(buf.length <= (values[2] || values[0]) * 1000);
    console.log("Passed", id, ext, buf.length);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  server.close();
}
