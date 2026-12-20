import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
server.listen(4177, "127.0.0.1");
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  let sizes = [];
  p.on("response", async (r) => {
    const data = await r.body().catch(() => null);
    if (data) sizes.push([r.url(), data.length]);
  });
  const s = await p.context().newCDPSession(p);
  await s.send("Network.enable");
  await s.send("Network.setCacheDisabled", { cacheDisabled: true });
  await s.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 80,
    downloadThroughput: 375000,
    uploadThroughput: 150000,
  });
  await s.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await p.addInitScript(() => {
    window.metrics = { lcpMs: null, shift: 0 };
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        window.metrics.lcpMs = Math.round(e.startTime);
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (!e.hadRecentInput) window.metrics.shift += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  for (const route of [
    "/",
    "/merge-pdf/",
    "/exam-document-checker/",
    "/organize-pdf/",
  ]) {
    let rows = [];
    for (let i = 0; i < 3; i++) {
      sizes = [];
      await p.goto("http://127.0.0.1:4177" + route);
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(450);
      rows.push({
        ...(await p.evaluate(() => window.metrics)),
        load: Math.round(
          await p.evaluate(
            () => performance.getEntriesByType("navigation")[0].loadEventEnd,
          ),
        ),
        bytes: sizes.reduce((s, x) => s + x[1], 0),
        js: sizes
          .filter((x) => x[0].endsWith(".js"))
          .reduce((s, x) => s + x[1], 0),
      });
    }
    console.log(
      route,
      rows.sort((a, b) => a.load - b.load),
    );
  }
} finally {
  await b.close();
  server.close();
}
