const dict = JSON.parse(
  document.getElementById("messages")?.textContent || "{}",
);
export const t = (k) => dict[k] || k;
const displayKeys = [
  "Monthly payment",
  "Total interest",
  "Total payments",
  "Future value",
  "Interest",
  "Final price",
  "You save",
  "Tip",
  "Total",
  "Per person",
  "completed years",
  "words",
  "word",
  "characters",
  "character",
  "lines",
  "line",
  "pages",
  "files",
  "original",
  "smaller",
  "No size reduction",
  "Checking JPEG quality",
  "Encoding",
  "Reading PDF",
  "Copying",
  "Add another PDF to merge.",
  "Large selection. Close unused tabs or choose smaller files if memory is limited.",
  "High resolution image. Processing may use extra memory.",
  "Scan to verify before sharing.",
];
const labels = new RegExp(
  "\\b(" +
    displayKeys.map((k) => k.replaceAll(".", "\\.")).join("|") +
    ")(?=\\s|$|[.,])",
  "g",
);
export function status(msg) {
  if (!msg || !Object.keys(dict).length) return msg;
  if (Object.hasOwn(dict, msg)) return dict[msg];
  return msg
    .replace(/(Reading PDF|Copying) (\d+) of (\d+)/g, "$1 $2 / $3")
    .replace(labels, t);
}
export function failure(msg) {
  if (!Object.keys(dict).length || Object.hasOwn(dict, msg)) return t(msg);
  const numbers = (msg.match(/\d+(?:\.\d+)?/g) || []).join(" – ");
  if (msg.includes(" MB")) return t("Check the file limits.") + " ≈ " + numbers + " MB";
  if (/files|pages|MP/.test(msg))
    return t("Check the file limits.") + " " + numbers;
  return (
    t("Please check your input.") +
    " " +
    (msg.includes("whole number") ? t("Use a whole number.") + " " : "") +
    (numbers ? t("Allowed range") + " " + numbers : "")
  );
}
