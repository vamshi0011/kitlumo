import {lab} from "./lab-pages.js";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const prefix = "/kitlumo";
delete process.env.SITE_URL;
delete process.env.CF_PAGES_URL;
process.env.CF_PAGES_BRANCH = "preview";
process.env.PRODUCTION_BRANCH = "main";
await import("./build.js");
const pages = readdirSync("dist", { recursive: true }).filter((p) =>
  p.endsWith(".html"),
);
assert.equal(pages.length, 2261+20*lab.length);
for (const path of pages) {
  const file = "dist/" + path;
  const html = readFileSync(file, "utf8").replace(
    /(\s(?:href|src|content)=")\//g,
    (_, a) => a + prefix + "/",
  );
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    assert(url.startsWith(prefix + "/"), url);
    assert(existsSync("dist" + url.slice(prefix.length).split("#")[0]), url);
  }
  assert(html.includes("noindex"), path);
  writeFileSync(file, html);
}
writeFileSync("dist/.nojekyll", "");
await import("./device-test/build.js"); // Remove this line to retire the temporary page.
