import { createHash } from "node:crypto";
import { copyFileSync, readFileSync } from "node:fs";

// A cached entry can refer to chunks that disappeared on the next deployment.
// Give HTML its own content-addressed entry URLs. Keep stable filenames for
// older pages, worker URLs and tools that import sibling scripts directly.
export function pageAssets(outputs) {
  const names = new Map();
  for (const [path, info] of Object.entries(outputs)) {
    if (!info.entryPoint || !/^dist\/[\w-]+\.(js|css)$/.test(path)) continue;
    if (/-[A-Z0-9]{8}\.js$/.test(path) || /worker\.js$/.test(path)) continue;
    const hash = createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 16);
    const target = path.replace(/\.(js|css)$/, "." + hash + ".$1");
    copyFileSync(path, target);
    names.set(path.slice(4), target.slice(4));
  }
  return (html) => html.replace(
    /(\s(?:src|href)=")(\/[\w-]+\.(?:js|css))"/g,
    (full, prefix, path) => names.has(path) ? prefix + names.get(path) + '"' : full,
  );
}
