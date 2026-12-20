import factory from "@jsquash/avif/codec/enc/avif_enc.js";
import { defaultOptions } from "@jsquash/avif/meta.js";
self.onmessage = async ({ data: { buffer, width, height, quality } }) => {
  try {
    const codec = await factory({
      locateFile: () => new URL("avif_enc.wasm", import.meta.url).href,
    });
    const result = codec.encode(new Uint8Array(buffer), width, height, {
      ...defaultOptions,
      quality,
      speed: 8,
    });
    self.postMessage(result);
  } catch {
    self.postMessage(null);
  }
};
