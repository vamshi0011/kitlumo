import D from "decimal.js";
D.set({ precision: 55 });
export function check(ok, msg) {
  if (!ok) throw Error(msg);
}
export function validate([name, type, max, , integer], v) {
  if (["pdf", "image", "multiple"].includes(type)) return v;
  check(v !== "" && v != null, "Enter " + name.toLowerCase() + ".");
  if (type.includes(",")) {
    check(type.split(",").includes(v), "Invalid choice.");
    return v;
  }
  if (type === "date") {
    const parsed = new Date(v + "T00:00:00Z");
    check(/^\d{4}-\d{2}-\d{2}$/.test(v) && !v.startsWith("0000") &&
      Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === v,
      "Enter " + name.toLowerCase() + ".");
    return v;
  }
  if (["area", "text"].includes(type)) return v;
  v = String(v).trim();
  check(
    /^[+-]?(?:\d{1,16}(?:\.\d{0,12})?|\.\d{1,12})$/.test(v),
    "Use a decimal number with up to 12 decimal places.",
  );
  const n = new D(v);
  if (
    ["Principal", "Initial amount", "Original price", "Bill amount"].includes(
      name,
    )
  )
    check(n.dp() <= 2, "Enter amounts to the nearest cent.");
  check(
    n.gte(type) && n.lte(max) && (!integer || n.isInteger()),
    name +
      " must be " +
      (integer ? "a whole number " : "") +
      "between " +
      new D(type) +
      " and " +
      new D(max) +
      ".",
  );
  return n;
}
const money = (x) => x.toFixed(2),
  fmt = (x) => x.toSignificantDigits(16).toString();
function json(t, min) {
  try {
    JSON.parse(t);
  } catch {
    throw Error("Invalid JSON. Check quotes, commas and matching brackets.");
  }
  let result = "",
    depth = 0,
    prev = "";
  const line = () => (min ? "" : "\n" + "  ".repeat(depth));
  for (const [token] of t.matchAll(
    /"(?:\\.|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g,
  )) {
    let close = "}]".includes(token),
      open = "{[".includes(prev) && prev;
    if (close) depth--;
    check(
      depth <= 128 && result.length < 4000000,
      "JSON is too large or deeply nested.",
    );
    if ((close && !open) || (!close && open) || prev === ",") result += line();
    result += token === ":" && !min ? ": " : token;
    if ("{[".includes(token)) depth++;
    prev = token;
  }
  return result;
}
const chars = (t) =>
  Array.from(new Intl.Segmenter().segment(t), (s) => s.segment);
export function run(id, [a, b, c]) {
  switch (id) {
    case "percentage-calculator":
      if (a === "A% of B") return fmt(b.mul(c).div(100));
      if (a.startsWith("Change")) {
        check(b.gt(0), "Start with a positive value.");
        return fmt(c.minus(b).mul(100).div(b)) + "%";
      }
      check(!c.isZero(), "B cannot be zero.");
      return fmt(b.mul(100).div(c)) + "%";
    case "discount-calculator": {
      let price = a.mul(new D(100).minus(b)).div(100).toDP(2);
      return (
        "Final price   " +
        money(price) +
        "\nYou save   " +
        money(a.toDP(2).minus(price))
      );
    }
    case "loan-emi": {
      let r = b.div(1200),
        p = r.isZero()
          ? a.div(c)
          : a.mul(r).div(new D(1).minus(r.plus(1).pow(c.neg())));
      return (
        "Monthly payment   " +
        money(p) +
        "\nTotal interest   " +
        money(p.mul(c).minus(a)) +
        "\nTotal payments   " +
        money(p.mul(c))
      );
    }
    case "compound-interest": {
      let v = a.mul(b.div(100).plus(1).pow(c));
      return "Future value   " + money(v) + "\nInterest   " + money(v.minus(a));
    }
    case "tip-calculator": {
      let tip = a.mul(b).div(100).toDP(2),
        total = a.toDP(2).plus(tip),
        p = total.div(c).toDP(2, D.ROUND_DOWN),
        extra = total.minus(p.mul(c)).mul(100);
      return (
        "Tip   " +
        money(tip) +
        "\nTotal   " +
        money(total) +
        "\n" +
        (extra.isZero()
          ? "Per person   " + money(p)
          : extra +
            " × " +
            money(p.plus(".01")) +
            " and " +
            c.minus(extra) +
            " × " +
            money(p))
      );
    }
    case "age-calculator":
      check(a <= b, "Choose an end date on or after birth.");
      return (
        +b.slice(0, 4) -
        a.slice(0, 4) -
        (a.slice(5) > b.slice(5)) +
        " completed years"
      );
    case "bmi-calculator":
      return a.mul(10000).div(b.pow(2)).toFixed(2) + " kg/m²";
    case "length-converter": {
      const u = {
        m: 1,
        km: 1000,
        mm: 0.001,
        cm: 0.01,
        ft: 0.3048,
        in: 0.0254,
        mi: 1609.344,
        yd: 0.9144,
      };
      return fmt(a.mul(u[b]).div(u[c])) + " " + c;
    }
    case "word-counter": {
      const label = (n, unit) => n + " " + unit + (n === 1 ? "" : "s");
      return [
        label((a.match(/\S+/gu) || []).length, "word"),
        label(chars(a).length, "character"),
        label(a ? a.split(/\r?\n/).length : 0, "line"),
      ].join("  ·  ");
    }
    case "reverse-text":
      return chars(a).reverse().join("");
    case "remove-duplicates":
      return [...new Set(a.split(/\r?\n/))].join("\n");
    case "change-case":
      return b === "Uppercase"
        ? a.toUpperCase()
        : b === "Lowercase"
          ? a.toLowerCase()
          : Array.from(
              new Intl.Segmenter("en", { granularity: "word" }).segment(
                a.toLowerCase(),
              ),
              (s) =>
                s.isWordLike
                  ? s.segment.replace(/\p{L}/u, (m) => m.toUpperCase())
                  : s.segment,
            ).join("");
    case "json-formatter":
      return json(a, b === "Minify");
    case "url-converter":
      try {
        return b === "Encode" ? encodeURIComponent(a) : decodeURIComponent(a);
      } catch {
        throw Error("Check percent escapes and UTF-8 encoding.");
      }
    case "base64":
      try {
        return b === "Encode"
          ? btoa(
              Array.from(new TextEncoder().encode(a), (x) =>
                String.fromCharCode(x),
              ).join(""),
            )
          : new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
              Uint8Array.from(atob(a), (s) => s.charCodeAt(0)),
            );
      } catch {
        throw Error("Enter valid Base64 containing UTF-8 text.");
      }
    case "uuid-generator":
      return Array.from({ length: +a }, () => crypto.randomUUID()).join("\n");
    case "password-generator": {
      const alphabet =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
      return Array.from(
        crypto.getRandomValues(new Uint8Array(+a)),
        (n) => alphabet[n % 64],
      ).join("");
    }
    default:
      throw Error("Unknown operation.");
  }
}
export function pages(t, count) {
  const set = new Set();
  for (let item of t.split(",")) {
    let m = item.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    check(m, "Enter pages like 1,3-5.");
    let start = +m[1],
      end = +(m[2] || m[1]);
    check(
      start >= 1 && start <= end && end <= count,
      "Choose pages between 1 and " + count + ".",
    );
    for (let i = start; i <= end; i++) set.add(i - 1);
  }
  return [...set];
}
