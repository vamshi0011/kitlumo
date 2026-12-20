import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
function read(name) {
  const map = new Map();
  for (const line of readFileSync(name, "utf8").trim().split(/\r?\n/)) {
    const [slug, ...data] = line.split("|");
    assert(!map.has(slug) && !/[<>]/.test(line), slug);
    map.set(slug, data);
  }
  return map;
}
const notes = read("guide-notes.txt"),
  examples = read("guide-examples.txt");
export function checkGuides(pages) {
  assert.equal(examples.size, 88);
  assert.equal(new Set([...examples.values()].map((v) => v[1])).size, 88);
  for (const key of examples.keys())
    assert(pages.includes("/" + key + "/"), key);
}
export function appendGuide(path, html) {
  const example = examples.get(path.slice(1, -1));
  if (!example) return html;
  const [keys, q, a] = example;
  const items = [[q, a], ...keys.split(" ").map((k) => notes.get(k))];
  assert.equal(new Set(items).size, 5);
  assert(
    items
      .map(([, answer]) => answer)
      .join(" ")
      .split(/\s+/).length >= 300,
    path,
  );
  const article =
    '<article class="toolGuide"><h2>Frequently asked questions</h2>' +
    items
      .map(
        ([question, answer]) =>
          "<h3>" + question + "</h3><p>" + answer + "</p>",
      )
      .join("") +
    "</article>";
  assert(html.includes("</main>"), path);
  return html.replace("</main>", article + "</main>");
}
