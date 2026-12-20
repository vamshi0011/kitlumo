import decode from "heic-decode";
self.onmessage = async ({ data: { buffer, limit } }) => {
  let images;
  try {
    images = await decode.all({ buffer: new Uint8Array(buffer) });
    const { width: w, height: h } = images[0];
    if (!w || !h || w * h > limit.mp * 1e6 || Math.max(w, h) > limit.side)
      throw Error();
    const { data } = await images[0].decode();
    self.postMessage({ w, h, data }, [data.buffer]);
  } catch {
    self.postMessage(null);
  } finally {
    images?.dispose();
  }
};
