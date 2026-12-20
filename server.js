import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
const headers = Object.fromEntries(
  readFileSync("dist/_headers", "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((s) => {
      let i = s.indexOf(":");
      return [s.slice(0, i).trim(), s.slice(i + 1).trim()];
    }),
);
export const server = createServer((req, res) => {
  let path = new URL(req.url, "http://localhost").pathname;
  if (path.endsWith("/")) path += "index.html";
  const mime = {
    ".html": "text/html; charset=UTF-8",
    ".json": "application/json",
    ".bin": "application/octet-stream",
    ".webmanifest": "application/manifest+json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".wasm": "application/wasm",
    ".gz": "application/octet-stream",
    ".bcmap": "application/octet-stream",
    ".ttf": "font/ttf",
    ".pfb": "application/octet-stream",
    ".js": "text/javascript",
    ".css": "text/css",
    ".woff2": "font/woff2",
    ".txt": "text/plain",
    ".xml": "application/xml",
  }[extname(path)];
  try {
    if (!mime || path.includes("..")) throw Error();
    const body = readFileSync("dist" + path);
    res.writeHead(200, { ...headers, "Content-Type": mime });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/html" });
    res.end(readFileSync("dist/404.html"));
  }
});
if (process.argv[1].endsWith("server.js"))
  server.listen(4173, "127.0.0.1", () => console.log("http://127.0.0.1:4173"));
