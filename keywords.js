// Local analysis of English Google Search Console Queries.csv exports.
import { readFileSync } from "node:fs";
function parse(file) {
  const lines = readFileSync(file, "utf8")
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  function split(s) {
    let quoted = false,
      field = "",
      values = [];
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '"') {
        if (quoted && s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = !quoted;
      } else if (c === "," && !quoted) {
        values.push(field);
        field = "";
      } else field += c;
    }
    if (quoted) throw Error("Malformed CSV");
    return values.concat(field);
  }
  const labels = split(lines.shift()).map((x) => x.trim().toLowerCase());
  const indices = [
    /^(top )?quer(y|ies)$/,
    /^clicks$/,
    /^impressions$/,
    /^(average )?position$/,
  ].map((re) => labels.findIndex((x) => re.test(x)));
  if (indices.includes(-1))
    throw Error(
      "Use the English Queries.csv export with clicks, impressions and position.",
    );
  return new Map(
    lines.map((line) => {
      const row = split(line);
      const [query, ...numbers] = indices.map((i) => row[i]);
      const [clicks, impressions, position] = numbers.map((n) =>
        Number(n.replaceAll(",", "")),
      );
      if (
        !query ||
        !numbers.every(Boolean) ||
        ![clicks, impressions, position].every(Number.isFinite)
      )
        throw Error("Invalid search report row");
      return [
        query,
        {
          query,
          clicks,
          impressions,
          ctr: impressions
            ? ((clicks * 100) / impressions).toFixed(2) + "%"
            : "—",
          position,
        },
      ];
    }),
  );
}
const [now, then] = process.argv.slice(2);
if (!now) throw Error("Usage: node keywords.js current.csv [previous.csv]");
const previous = then ? parse(then) : new Map();
const rows = [...parse(now).values()]
  .sort((a, b) => b.impressions - a.impressions)
  .map((row) => {
    const old = previous.get(row.query);
    return old
      ? {
          ...row,
          clickChange: row.clicks - old.clicks,
          rankGain: +(old.position - row.position).toFixed(2),
        }
      : row;
  });
console.table(rows.slice(0, 30));
console.log("Queries on the edge of page one (average positions 8 to 20)");
console.table(
  rows.filter((row) => row.position >= 8 && row.position <= 20).slice(0, 20),
);
