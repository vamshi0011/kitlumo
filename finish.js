import { readFileSync } from "node:fs";
const words = {
  en: [
    "Your files stay on your device",
    "No upload",
    "No sign-up",
    "Files ready on this page",
    "Download clicks on this browser",
  ],
  te: [
    "మీ ఫైళ్లు మీ పరికరంలోనే ఉంటాయి",
    "అప్‌లోడ్ అవసరం లేదు",
    "ఖాతా అవసరం లేదు",
    "ఈ పేజీలో సిద్ధమైన ఫైళ్లు",
    "ఈ బ్రౌజర్‌లో డౌన్‌లోడ్ క్లిక్‌లు",
  ],
  hi: [
    "आपकी फ़ाइलें आपके डिवाइस पर ही रहती हैं",
    "अपलोड नहीं",
    "खाता ज़रूरी नहीं",
    "इस पेज पर तैयार फ़ाइलें",
    "इस ब्राउज़र में डाउनलोड क्लिक",
  ],
  es: [
    "Tus archivos se quedan en tu dispositivo",
    "Sin subir archivos",
    "Sin registro",
    "Archivos listos en esta página",
    "Clics de descarga en este navegador",
  ],
  fr: [
    "Vos fichiers restent sur votre appareil",
    "Sans envoi",
    "Sans inscription",
    "Fichiers prêts sur cette page",
    "Clics de téléchargement dans ce navigateur",
  ],
  de: [
    "Dateien bleiben auf deinem Gerät",
    "Kein Upload",
    "Ohne Anmeldung",
    "Fertige Dateien auf dieser Seite",
    "Download-Klicks in diesem Browser",
  ],
  pt: [
    "Os ficheiros ficam no seu dispositivo",
    "Sem envio",
    "Sem registo",
    "Ficheiros prontos nesta página",
    "Cliques de transferência neste navegador",
  ],
  ar: [
    "تبقى ملفاتك على جهازك",
    "دون رفع",
    "دون تسجيل",
    "ملفات جاهزة في هذه الصفحة",
    "نقرات التنزيل في هذا المتصفح",
  ],
  it: [
    "I file restano sul dispositivo",
    "Nessun caricamento",
    "Senza registrazione",
    "File pronti in questa pagina",
    "Clic sui download in questo browser",
  ],
  id: [
    "File tetap di perangkat Anda",
    "Tanpa unggahan",
    "Tanpa daftar",
    "File siap di halaman ini",
    "Klik unduhan di peramban ini",
  ],
  ja: [
    "ファイルは端末内で処理されます",
    "アップロード不要",
    "登録不要",
    "このページで作成したファイル",
    "このブラウザーでのダウンロードクリック数",
  ],
  ko: [
    "파일은 기기에 남습니다",
    "업로드 불필요",
    "가입 불필요",
    "이 페이지에서 만든 파일",
    "이 브라우저의 다운로드 클릭 수",
  ],
  zh: [
    "文件保留在您的设备上",
    "无需上传",
    "无需注册",
    "本页已生成文件",
    "此浏览器中的下载点击次数",
  ],
  pl: [
    "Pliki pozostają na urządzeniu",
    "Bez wysyłania",
    "Bez rejestracji",
    "Gotowe pliki na tej stronie",
    "Kliknięcia pobierania w tej przeglądarce",
  ],
  nl: [
    "Bestanden blijven op je apparaat",
    "Geen upload",
    "Geen account nodig",
    "Bestanden klaar op deze pagina",
    "Downloadklikken in deze browser",
  ],
  tr: [
    "Dosyalar cihazınızda kalır",
    "Yükleme yok",
    "Üyelik gerekmez",
    "Bu sayfada hazırlanan dosyalar",
    "Bu tarayıcıdaki indirme tıklamaları",
  ],
  vi: [
    "Tệp vẫn ở trên thiết bị của bạn",
    "Không tải lên",
    "Không đăng ký",
    "Tệp sẵn sàng trên trang này",
    "Lượt nhấp tải xuống trên trình duyệt này",
  ],
  th: [
    "ไฟล์อยู่ในอุปกรณ์ของคุณ",
    "ไม่ต้องอัปโหลด",
    "ไม่ต้องสมัคร",
    "ไฟล์ที่สร้างในหน้านี้",
    "คลิกดาวน์โหลดในเบราว์เซอร์นี้",
  ],
  ta: [
    "கோப்புகள் உங்கள் சாதனத்திலேயே இருக்கும்",
    "பதிவேற்றம் இல்லை",
    "பதிவு தேவையில்லை",
    "இந்தப் பக்கத்தில் தயாரான கோப்புகள்",
    "இந்த உலாவியில் பதிவிறக்கக் கிளிக்குகள்",
  ],
  bn: [
    "ফাইল আপনার ডিভাইসেই থাকে",
    "আপলোড নেই",
    "নিবন্ধন নেই",
    "এই পাতায় প্রস্তুত ফাইল",
    "এই ব্রাউজারে ডাউনলোড ক্লিক",
  ],
};
const cache = new Map();
export function finish(html, icon) {
  const lang = html.match(/<html lang="(.*?)"/)[1];
  if (!cache.has(lang)) {
    const home = readFileSync(
      "dist/" + (lang === "en" ? "" : lang + "/") + "index.html",
      "utf8",
    );
    const [statement, privateText, account, done, clicks] = words[lang];
    const prefix = lang === "en" ? "/" : "/" + lang + "/";
    const link = (id) => {
      const title = home
        .split('data-id="' + id + '"')[1]
        .split("<h3>")[1]
        .split("</h3>")[0];
      return '<a href="' + prefix + id + '/">' + title + "</a>";
    };
    const heading = home.match(/id="heading">([^<]*)/)[1];
    const count = home.match(/id="count"[^>]*>([^<]*)/)[1];
    const language = new Intl.DisplayNames([lang], { type: "language" }).of(
      lang,
    );
    const trust =
      '<div class="klTrust"><span>' +
      icon("ShieldCheck", 19) +
      privateText +
      "</span><span>" +
      icon("UserRoundCheck", 19) +
      account +
      "</span><span>" +
      icon("Layers", 18) +
      count +
      "</span></div>";
    const searchLabel = home.match(/<input[^>]*type="search"[^>]*aria-label="([^"]+)"/)?.[1] || heading;
    const footer =
      '<div class="wrap klFoot" data-search-label="' + searchLabel + '"><div class="klIdentity">$1<p>' +
      statement +
      '</p><button class="klLanguage" type="button">' +
      icon("Globe", 16) +
      language +
      icon("ChevronUp", 14) +
      "</button></div><div><strong>PDF</strong>" +
      ["compress-pdf", "merge-pdf", "office-export", "edit-pdf"]
        .map(link)
        .join("") +
      "</div><div><strong>" +
      heading +
      "</strong>" +
      [
        "resize-image",
        "exam-document-checker",
        "typing-test",
        "cgpa-percentage",
      ]
        .map(link)
        .join("") +
      '</div><div><strong>Kitlumo</strong>$2</div></div><div class="wrap klBottom"><span>© Kitlumo</span><span hidden id="klPrepared">' +
      done +
      ' <b>0</b></span><span id="klClicks" hidden>' +
      clicks +
      ' <b>0</b></span><button type="button" aria-label="' +
      heading +
      ' ↑">↑</button></div>';
    cache.set(lang, { trust, footer });
  }
  const { trust, footer } = cache.get(lang);
  return html
    .replace(
      /(<article data-id="office-export"[\s\S]*?<\/h3>)/,
      '$1<small class="klFormats">DOCX · XLSX · PPTX · CSV · ODT · RTF · EPUB · SVG</small>',
    )
    .replace(
      /<footer><div class="wrap">(<a class="brand".*?<\/a>)(.*?)<\/div><\/footer>/,
      "<footer>" + footer + "</footer>",
    )
    .replace('<section id="tools">', trust + '<section id="tools">');
}
