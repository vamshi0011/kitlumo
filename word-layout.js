// Require repeated, aligned column starts before inferring an editable table.
// Prose and ambiguous rows keep their reading order.
export function readRows(items) {
  const rows = [];
  for (const t of items
    .filter((t) => t.str?.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])) {
    const y = t.transform[5];
    let last = rows.at(-1);
    if (!last || Math.abs(last.y - y) > Math.max(2, t.height * 0.4)) {
      last = { y, tokens: [] };
      rows.push(last);
    }
    last.tokens.push(t);
  }
  return rows.map(({ tokens }) => {
    const cells = [];
    for (const t of tokens.sort((a, b) => a.transform[4] - b.transform[4])) {
      const x = t.transform[4],
        prev = cells.at(-1),
        gap = x - prev?.end;
      if (prev && gap < Math.max(12, 0.9 * t.height)) {
        prev.text += (gap > 1 ? " " : "") + t.str.trim();
        prev.end = x + t.width;
      } else cells.push({ x, end: x + t.width, text: t.str.trim(), size: t.height });
    }
    return cells;
  });
}
// Infer column edges from repeated full rows. Only fill a missing cell
// between two confirmed rows, never guess where ambiguous values belong.
export function blocks(rows) {
  const out = [];
  for (let i = 0; i < rows.length;) {
    const row = rows[i];
    let end = i + 1;
    const table = [row.map(c => c.text)];
    if (row.length >= 2 && row.length <= 10) {
      const aligned = cells => cells?.length === row.length &&
        cells.every((c, j) => Math.abs(c.x - row[j].x) <= 6);
      while (end < rows.length) {
        const cells = rows[end];
        if (aligned(cells)) table.push(cells.map(c => c.text));
        else if (cells.length >= 2 && cells.length < row.length && aligned(rows[end+1])) {
          const projected = row.map(() => "");
          let last = -1;
          for (const cell of cells) {
            const j = row.findIndex(ref => Math.abs(ref.x - cell.x) <= 6);
            if (j <= last) { last = -2; break; }
            projected[j] = cell.text;
            last = j;
          }
          if (last < 0) break;
          table.push(projected);
        } else break;
        end++;
      }
    }
    if (table.length > 1) {
      const widths = row.map((c,j) => Math.max(24, (row[j+1]?.x ??
        Math.max(...rows.slice(i,end).map(r => r.at(-1).end))) - c.x));
      const total = widths.reduce((a,b) => a+b,0);
      out.push({table, widths: widths.map(w => Math.round(9000*w/total))});
    } else out.push({line: row.map(c => c.text).join("\t"), size: row[0]?.size});
    i = end;
  }
  return out;
}
export async function wordPages(pages) {
  const {
    Table,
    TableRow,
    TableCell,
    Paragraph,
    TextRun,
    Tab,
    WidthType,
    AlignmentType,
  } = await import("docx");
  const children = [];
  for (const [i, page] of pages.entries()) {
    const parts = page.length ? page : [{ line: "" }];
    for (const [j, part] of parts.entries()) {
      const pageBreakBefore = i > 0 && j === 0;
      if (part.table) {
        if (pageBreakBefore)
          children.push(
            new Paragraph({
              pageBreakBefore,
              spacing: { before: 0, after: 0, line: 20 },
            }),
          );
        const width = Math.floor(9000 / part.table[0].length);
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: part.widths || part.table[0].map(() => width),
            rows: part.table.map(
              (cells, n) =>
                new TableRow({
                  cantSplit: true,
                  children: cells.map(
                    (value) =>
                      new TableCell({
                        margins: { top: 60, bottom: 60, left: 100, right: 100 },
                        children: [
                          new Paragraph({
                            alignment: /^\d+([.,]\d+)?%?$/.test(value)
                              ? AlignmentType.RIGHT
                              : AlignmentType.LEFT,
                            children: [
                              new TextRun({
                                text: value,
                                rightToLeft: /[\u0590-\u08ff]/u.test(value),
                              }),
                            ],
                          }),
                        ],
                      }),
                  ),
                }),
            ),
          }),
        );
      } else {
        const line = part.line;
        children.push(
          new Paragraph({
            pageBreakBefore,
            bidirectional: /^[\s\d]*[\u0590-\u08ff]/u.test(line),
            children: line
              .split("\t")
              .flatMap((text, k) => [
                ...(k ? [new TextRun({ children: [new Tab()] })] : []),
                new TextRun({
                  text,
                  size: part.size ? Math.round(Math.min(36, Math.max(8, part.size)) * 2) : undefined,
                  rightToLeft: /[\u0590-\u08ff]/u.test(text),
                }),
              ]),
          }),
        );
      }
    }
  }
  return children;
}
