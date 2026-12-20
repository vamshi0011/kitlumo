import { blockBytes, limitLabel } from "./sizes.js";
// Read only format headers, never a full bitmap during selection.

export function limits(env = navigator) {
  const small =
    (env.deviceMemory && env.deviceMemory <= 4) ||
    env.userAgentData?.mobile ||
    /Android|iPhone|iPad|iPod/i.test(env.userAgent) ||
    env.maxTouchPoints > 1;
  return small
    ? { mb: 20, warn: 10, mp: 12, side: 8192, files: 10, pages: 250 }
    : { mb: 40, warn: 25, mp: 32, side: 16384, files: 25, pages: 1000 };
}
export function dimensions(w, h, l) {
  if (!w || !h || w * h > l.mp * 1e6 || Math.max(w, h) > l.side)
    throw Error(
      "Image too large or invalid. Choose up to " +
        l.mp +
        " MP and " +
        l.side +
        " pixels per side on this device.",
    );
  return [w, h];
}
function readSize(a) {
  const d = new DataView(a),
    b = new Uint8Array(a);
  const tag = (i) => String.fromCharCode(...b.subarray(i, i + 4));
  if (b.length < 24) return;
  if (
    d.getUint32(0) === 0x89504e47 &&
    d.getUint32(4) === 0x0d0a1a0a &&
    tag(12) === "IHDR"
  )
    return [d.getUint32(16), d.getUint32(20)];
  if (tag(0) === "RIFF" && tag(8) === "WEBP" && b.length >= 30) {
    const u = (i) => b[i] + 256 * b[i + 1] + 65536 * b[i + 2];
    if (tag(12) === "VP8X") return [1 + u(24), 1 + u(27)];
    if (tag(12) === "VP8L" && b[20] === 47) {
      let n = d.getUint32(21, true);
      return [1 + (n & 16383), 1 + ((n >>> 14) & 16383)];
    }
    if (tag(12) === "VP8 " && u(23) === 0x2a019d)
      return [d.getUint16(26, true) & 16383, d.getUint16(28, true) & 16383];
  }
  if (d.getUint16(0) === 0xffd8) {
    let i = 2;
    while (i + 8 < b.length && b[i] === 255) {
      while (b[i] === 255) i++;
      const mark = b[i++];
      if (i + 7 > b.length || mark === 218 || mark === 217) return;
      let len = d.getUint16(i);
      if (len < 2) return;
      if (
        [
          192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207,
        ].includes(mark) &&
        len >= 7
      )
        return [d.getUint16(i + 5), d.getUint16(i + 3)];
      i += len;
    }
  }
}
export async function inspect(files, group, l = limits()) {
  if (!files.length) throw Error("Choose a file to start.");
  if (files.length > (group === "Images" ? 1 : l.files))
    throw Error(
      "Too many files. Choose up to " +
        (group === "Images" ? 1 : l.files) +
        ".",
    );
  const bytes = files.reduce((n, f) => n + f.size, 0);
  if (bytes > l.mb * blockBytes)
    throw Error(
      "File limit exceeded. Device limit " + limitLabel(l.mb * blockBytes) + ". Choose smaller files.",
    );
  const warning =
    bytes >= l.warn * blockBytes
      ? "Large selection. Close unused tabs or choose smaller files if memory is limited."
      : "";
  if (group === "Images") {
    const size = readSize(await files[0].slice(0, 512 * 1024).arrayBuffer());
    if (!size)
      throw Error(
        "Cannot verify the image dimensions. Choose a valid PNG, JPEG or WebP.",
      );
    const [w, h] = dimensions(...size, l);
    return {
      bytes,
      warning:
        warning ||
        (w * h >= l.mp * 800000
          ? "High resolution image. Processing may use extra memory."
          : ""),
      size,
    };
  }
  for (const f of files) {
    const head = new TextDecoder().decode(await f.slice(0, 1024).arrayBuffer());
    if (!head.includes("%PDF-"))
      throw Error(
        "Choose valid PDF documents. One of the files has no readable PDF header.",
      );
  }
  return { bytes, warning };
}
