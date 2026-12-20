import * as tf from "@tensorflow/tfjs";
export async function upscale(img, progress) {
  await tf.ready();
  const model = await tf.loadLayersModel(
    new URL("./models/model.json", import.meta.url).href,
  );
  const c = document.createElement("canvas");
  c.width = img.width * 2;
  c.height = img.height * 2;
  const input = tf.browser.fromPixels(img);
  try {
    const size = 48,
      total = Math.ceil(img.width / size) * Math.ceil(img.height / size);
    let done = 0;
    for (let y = 0; y < img.height; y += size)
      for (let x = 0; x < img.width; x += size) {
        const left = Math.max(0, x - 8),
          top = Math.max(0, y - 8);
        const tile = tf.tidy(() => {
          const patch = input.slice(
            [top, left, 0],
            [
              Math.min(y + size + 8, img.height) - top,
              Math.min(x + size + 8, img.width) - left,
              3,
            ],
          );
          return model
            .predict(patch.expandDims().toFloat())
            .squeeze([0])
            .clipByValue(0, 255)
            .round()
            .toInt();
        });
        const temp = document.createElement("canvas");
        try {
          await tf.browser.toPixels(tile, temp);
        } finally {
          tile.dispose();
        }
        const w = Math.min(size, img.width - x) * 2,
          h = Math.min(size, img.height - y) * 2;
        c.getContext("2d").drawImage(
          temp,
          (x - left) * 2,
          (y - top) * 2,
          w,
          h,
          x * 2,
          y * 2,
          w,
          h,
        );
        progress((++done / total) * 95);
        await tf.nextFrame();
      }
    return c;
  } finally {
    model.dispose();
    input.dispose();
  }
}
