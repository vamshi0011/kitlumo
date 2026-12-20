// Memory limits use blocks of 2^20 bytes. Display sizes use decimal units.
export const blockBytes = 2 ** 20;
export const pdfTaskCap = 15 * blockBytes;
export function fileSize(bytes) {
  if (bytes < 1e6) return bytes / 1000 + " KB";
  return (bytes / 1e6).toFixed(2) + " MB";
}
export const limitLabel = bytes => "≈ " + fileSize(bytes);
