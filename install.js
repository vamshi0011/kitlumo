import { Resvg } from "@resvg/resvg-js";
import { cpSync } from "node:fs";
export function install(write, logo) {
  cpSync("node_modules/@upscalerjs/default-model/models", "dist/models", {
    recursive: true,
  });
  const icons = [192, 512].map((size) => {
    const src = "icon-" + size + ".png";
    write(
      src,
      new Resvg(logo, {
        background: "#faf9f6",
        fitTo: { mode: "width", value: size },
      })
        .render()
        .asPng(),
    );
    return { src, sizes: size + "x" + size, type: "image/png" };
  });
  write(
    "manifest.webmanifest",
    JSON.stringify({
      name: "Kitlumo",
      short_name: "Kitlumo",
      start_url: "./",
      scope: "./",
      display: "standalone",
      background_color: "#faf9f6",
      theme_color: "#ff6129",
      icons,
    }),
  );
}
