// Parse a complete unit token. Never accept a suffix of a grouped number.
export function uploadRule(raw, kind) {
  const s = raw.normalize("NFKC").trim().toLowerCase();
  if (!s || s.length > 2048) return;
  // Never interpret a decimal or a grouped dimension as a smaller integer.
  if (/\d\s*(?:to|through|…|—)\s*\d|\d\s+\d{3}\s*(?:px\s*)?[×x]|[×x]\s*\d+\s+\d{3}\b|\b(?:dpi|ppi)\b/u.test(s))
    return;
  const sizes = [
    ...s.matchAll(/(?:^|[^\p{L}\p{N}_.,+-])(\d+(?:[.,]\d+)?)\s*(kb|mb)\b/gu),
  ];
  // An unparsed size must not silently become a dimensions-only instruction.
  if ((s.match(/(?:kb|mb)\b/g) || []).length !== sizes.length) return;
  const dims = [...s.matchAll(
    /(?:^|[^\p{L}\p{N}_.,+-])(\d+)\s*(?:px|pixels?)?\s*[×x]\s*(\d+)(?![\p{N}_]|[.,]\d)(?:\s*(?:px|pixels?)\b|(?![\p{L}]))/gu,
  )];
  const bounds = s.replace(
    /(?:must not|cannot|can't|should not|do not|not to) exceed\b|\b(?:file|pdf|photo|size|image) exceeds\b|\bno more than\b/g,
    "maximum",
  );
  if (
    /\b(min|minimum|minimal|exact|exactly|at least|between|must exceed|exceed|exceeds|below minimum|above|over|no less than|not below|greater than|larger than|more than|equal to|png|webp|gif|heic|avif|tiff|cm|mm|inch|inches|kib|mib|gb|bytes?)\b|[>≥]|[-−+]\s*\d|\d\s*[-–]\s*\d|\d[.,]\d+[.,]\d|\d\s+\d{3}\s*(?:kb|mb)/.test(
      bounds,
    )
  )
    return;
  if (sizes.length > 1 || dims.length > 1 || (!sizes.length && !dims.length))
    return;
  const [, amount = "", unit] = sizes[0] || [];
  if (amount && (/^[1-9]\d*[,]\d{3}$/.test(amount) || amount.length > 14))
    return;
  // Decimal MB to integer KB without binary floating point rounding.
  const [whole, fraction = ""] = amount.split(/[.,]/);
  const digits = unit === "mb" ? 3 : 0;
  if (/[1-9]/.test(fraction.slice(digits))) return;
  const kb = Number(whole + fraction.slice(0, digits).padEnd(digits, "0"));
  if (amount && kb === 0) return;
  const [, w, h] = dims[0] || [];
  if (kind === "pdf") {
    if (w || kb < 5 || kb > 200000 || /photo|jpe?g|image/.test(s)) return;
  } else if (
    kind !== "photo" ||
    !w ||
    +w < 1 ||
    +h < 1 ||
    +w > 4096 ||
    +h > 4096 ||
    kb > 5000 ||
    /pdf/.test(s)
  )
    return;
  return { kb, w, h, confirm: amount.includes(",") };
}
const countMessages = {
  en: "Choose up to 10 files.",
  te: "గరిష్ఠంగా 10 ఫైళ్లను ఎంచుకోండి.",
  hi: "अधिकतम 10 फ़ाइलें चुनें।",
  es: "Elige hasta 10 archivos.",
  pt: "Selecione até 10 ficheiros.",
  de: "Wähle bis zu 10 Dateien aus.",
  fr: "Sélectionnez au maximum 10 fichiers.",
  ar: "اختر حتى 10 ملفات.",
  id: "Pilih hingga 10 berkas.",
  ta: "அதிகபட்சம் 10 கோப்புகளைத் தேர்ந்தெடுக்கவும்.",
  it: "Seleziona al massimo 10 file.",
  ja: "ファイルは10個まで選択できます。",
  ko: "파일을 최대 10개까지 선택하세요.",
  nl: "Kies maximaal 10 bestanden.",
  pl: "Wybierz maksymalnie 10 plików.",
  zh: "最多选择 10 个文件。",
  vi: "Chọn tối đa 10 tệp.",
  bn: "সর্বাধিক 10টি ফাইল বেছে নিন।",
  th: "เลือกได้สูงสุด 10 ไฟล์",
  tr: "En fazla 10 dosya seçin.",
};
export function fileCountError(n) {
  return (
    (countMessages[document.documentElement.lang] || countMessages.en) +
    " (" +
    n +
    " / 10)"
  );
}
