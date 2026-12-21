import assert from "node:assert/strict";
import { uploadRule } from "./upload-rules.js";

for (const text of [
  "300.5x300 px", "300x300.5 px", "300x300dpi", "300x300 dpi",
  "300x300mm", "1,200x800", "1 200x800", "800 x 1 200 px",
  "300x300 px .5MB", "300x300 100 to 200 KB", "5e20 KB", "100 to 200 KB",
  "100—200 KB", "300x300x400", "1.0001 MB",
]) {
  for (const type of ["photo", "pdf"])
    assert.equal(uploadRule(text, type), undefined, text);
}
for (const size of ["300 x 400", "300px × 400px", "300 pixels x 400 pixels", "３００×４００ px"]) {
  const rule = uploadRule("Photo " + size + ", maximum 200 KB", "photo");
  assert.deepEqual(rule, { w: "300", h: "400", kb: 200, confirm: false }, size);
}
for (let kb = 5; kb <= 5000; kb++) {
  const mb = (kb / 1000).toFixed(3);
  assert.equal(uploadRule("PDF under " + mb + " MB", "pdf")?.kb, kb);
}
assert.equal(uploadRule("PDF 0,2 MB", "pdf").confirm, true);
console.log("Upload rules passed for 4,996 decimal limits, valid dimensions and ambiguous inputs");
