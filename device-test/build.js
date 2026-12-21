import { build } from "esbuild";
import { mkdirSync, copyFileSync } from "node:fs";

// Only pages.js calls this builder, after the public page list and offline manifest.
mkdirSync("dist/self-test", { recursive: true });
for (const file of ["index.html", "screen.css"])
  copyFileSync("device-test/" + file, "dist/self-test/" + file);
await build({
  entryPoints: ["device-test/run.js"],
  bundle: true, minify: true, target: "es2020",
  outfile: "dist/self-test/run.js",
  define: { KIT_REV: JSON.stringify((process.env.GITHUB_SHA || "preview").slice(0, 8)) }
});
