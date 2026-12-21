import assert from "node:assert/strict";
import { catalog } from "./catalog.js";
import { run, validate, pages } from "./engine.js";
let count = 0;
function test(id, args, expected) {
  const t = catalog.find((t) => t.id === id);
  const get = () =>
    run(
      id,
      t.fields.map((f, i) => validate(f, args[i])),
    );
  if (expected === null) assert.throws(get);
  else if (expected instanceof RegExp) assert.match(get(), expected);
  else assert.equal(get(), expected);
  count++;
}
test("percentage-calculator", ["A% of B", "15", "200"], "30");
test("percentage-calculator", ["A% of B", "", "200"], null);
test("percentage-calculator", ["Change from A to B", "80", "100"], "25%");
test("percentage-calculator", ["A as a percentage of B", "4", "0"], null);
test("discount-calculator", [100, 150], null);
test("discount-calculator", [100, 100], /Final price   0.00/);
test("discount-calculator", [100, 20], /Final price   80.00/);
test("tip-calculator", [100, 15, 1.5], null);
test("tip-calculator", [100, 0, 3], /1 × 33.34 and 2 × 33.33/);
test("loan-emi", [1200, 0, 12], /payment   100.00/);
test("loan-emi", [100000, 10, 24], /payment   4614.49/);
test("loan-emi", [100000, 10, 0], null);
test("bmi-calculator", [80, 200], "20.00 kg/m²");
test("age-calculator", ["2023-02-29", "2026-03-01"], null);
test("age-calculator", ["2000-01-31", "2026-04-31"], null);
test("age-calculator", ["2000-01-31", "10000-01-01"], null);
test("age-calculator", ["2000-02-29", "2021-02-28"], "20 completed years");
test("age-calculator", ["2000-02-29", "2021-03-01"], "21 completed years");
test("age-calculator", ["2021-01-01", "2000-01-01"], null);
test("length-converter", [1, "mi", "m"], "1609.344 m");
test("compound-interest", [100, 10, 2], /121.00/);
test(
  "json-formatter",
  ['{"n":9007199254740993,"n":1e400,"a":"a b"}', "Minify"],
  '{"n":9007199254740993,"n":1e400,"a":"a b"}',
);
test("json-formatter", ["{oops}", "Pretty print"], null);
test("word-counter", ["👋🏾 Hi"], /^2 words  ·  4 characters/);
test("change-case", ["hi there", "Title case"], "Hi There");
test("reverse-text", ["a👋🏾"], "👋🏾a");
test("remove-duplicates", ["x\ny\nx"], "x\ny");
test("url-converter", ["%", "Decode"], null);
test("url-converter", ["a+b", "Encode"], "a%2Bb");
test("base64", ["SGVsbG8=", "Decode"], "Hello");
test("base64", ["తెలుగు", "Encode"], Buffer.from("తెలుగు").toString("base64"));
test("password-generator", [12], /^[\w-]{12}$/);
test(
  "uuid-generator",
  [1],
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
);
assert.deepEqual(pages("3,1-2,3", 3), [2, 0, 1]);
for (let t of ["0", "5", "2-1", "1,", "1-1000000"])
  assert.throws(() => pages(t, 3));
test("tip-calculator", [1.005, 5, 1], null);
test(
  "word-counter",
  ["One small step"],
  "3 words  ·  14 characters  ·  1 line",
);
test("word-counter", ["A"], "1 word  ·  1 character  ·  1 line");
test("percentage-calculator", ["A as a percentage of B", 39, 120], "32.5%");
test("base64", ["Cat\n", "Encode"], "Q2F0Cg==");
test("url-converter", ["C++ & Tea", "Encode"], "C%2B%2B%20%26%20Tea");
test("age-calculator", ["2002-08-15", "2026-08-14"], "23 completed years");
test("discount-calculator", [1350, 10], /1215.00/);
test("length-converter", [7.375, "in", "mm"], "187.325 mm");
test("tip-calculator", [100, 15, 3], /1 × 38.34 and 2 × 38.33/);
test("compound-interest", [1000, 5, 3], /1157.63/);
test("compound-interest", [1000, 5, 4], /1215.51/);
test("bmi-calculator", [80, 180], "24.69 kg/m²");
test("reverse-text", ["red fox!"], "!xof der");
test(
  "change-case",
  ["MONTHLY report for API users", "Title case"],
  "Monthly Report For Api Users",
);
console.log(count + 6, "checks passed");
