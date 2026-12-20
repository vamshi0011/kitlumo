import {lab} from "./lab-pages.js";
import {languages} from "./search-pages.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalog } from "./catalog.js";
import { lessons } from "./editorial.js";
export function auditContent(pages, origin) {
  const titles = new Set(),
    descriptions = new Set(),
    answers = new Set(),
    counts = [];
  assert.equal(pages.length, 2260+20*lab.length);
  assert.equal(Object.keys(lessons).length, catalog.length);
  for (const path of pages) {
    const src = readFileSync("dist" + path + "index.html", "utf8");
    const title = src.match(/<title>(.*?)<\/title>/)[1];
    const description = src.match(
      /<meta name="description" content="([^"]+)"/,
    )[1];
    assert(!titles.has(title) && !descriptions.has(description), path);
    titles.add(title);
    descriptions.add(description);
    assert.equal((src.match(/<h1>/g) || []).length, 1);
    assert(!src.includes(">undefined<"));
    JSON.parse(
      src.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1],
    );
    if (path.startsWith("/en/") || pages.includes("/en/" + path.slice(4))) {
      const [, lang, slug] = path.split("/");
      assert(src.includes('<html lang="' + lang + '"'));
      for (const code of languages.map(l=>l.lang)) {
        const sibling = "/" + code + "/" + slug + "/";
        assert(src.includes('href="' + sibling + '" hreflang="' + code + '"'));
        if (origin)
          assert(
            src.includes(
              'hreflang="' + code + '" href="' + origin + sibling + '"',
            ),
          );
      }
      if (origin)
        assert(
          src.includes(
            'hreflang="x-default" href="' + origin + "/en/" + slug + '/"',
          ),
        );
    } else {
      const base = path.replace(/^\/([a-z]{2})\//, "/");
      for (const code of [...languages.map(l=>l.lang),"x-default"]) {
        const sibling =
          (code === "en" || code === "x-default" ? "" : "/" + code) + base;
        if (code !== "x-default")
          assert(
            src.includes('href="' + sibling + '" hreflang="' + code + '"'),
            path,
          );
        if (origin)
          assert(
            src.includes(
              'hreflang="' + code + '" href="' + origin + sibling + '"',
            ),
            path,
          );
      }
    }
    if (origin) {
      assert(src.includes('rel="canonical" href="' + origin + path + '"'));
      assert(
        readFileSync("dist/sitemap.xml", "utf8").includes(
          "<loc>" + origin + path + "</loc>",
        ),
      );
    }
    for (const [, link] of src.matchAll(/href="([^"]+)"/g)) {
      if (link.startsWith("#"))
        assert(src.includes('id="' + link.slice(1) + '"'), link);
      if (link.startsWith("/") && link.split("#")[0].endsWith("/"))
        assert(pages.includes(link.split("#")[0]));
    }
    const lesson = lessons[path.slice(1, -1)];
    if (!lesson) continue;
    const { faq } = lesson;
    assert.equal(faq.length, 5);
    for (const [q, a] of faq) {
      assert(
        q.endsWith("?") &&
          a.length > 60 &&
          !answers.has(a) &&
          src.includes("<summary>" + q + "</summary><p>" + a + "</p>"),
        q,
      );
      answers.add(a);
    }
    const words = Object.values(lesson)
      .flat(2)
      .join(" ")
      .trim()
      .split(/\s+/).length;
    assert(words >= 480, path + " has " + words + " words");
    counts.push(words);
  }
  assert.equal(counts.length, 22);
  console.log(
    "Guide words",
    counts.reduce((x, y) => x + y, 0),
    "range",
    Math.min(...counts),
    Math.max(...counts),
    "FAQ answers",
    answers.size,
  );
}
