// Site verisi: adres, menü, fiyatlar ve sayfa listesi. build.mjs ve check.mjs buradan okur.
export const SITE = { name: "Gelişim Tercüme", url: "https://gelisimtercume.com.tr/", lastmod: "2026-12-22" };

export const NAV = ["sozlu-tercume", "hizmetler", "fiyat-ve-sorular", "hakkimizda", "iletisim"];

// "…'den başlayan" tutarlar; ek build.mjs içinde eklenir.
export const PRICES = {
  asOf: "Aralık 2026",
  rows: [
    ["Yeminli (kaşe imzalı)", "400 TL", "500 TL"],
    ["Noter onaylı: pasaport, kimlik, ehliyet", "1.800 TL", "1.800 TL"],
    ["Noter onaylı: kişisel belgeler", "2.000 TL", "2.500 TL"],
    ["Noter onaylı: hukuki ve şirket evrakı", "2.000 TL", "2.500 TL"],
  ],
};

// slug "" = ana sayfa. menu: menü/alt bilgi adı. crumb: kırıntı adı. service: WhatsApp mesajındaki ad. flags: bayrak CSS'i gerekir mi.
const page = (slug, menu, service, title, description, extra = {}) => ({
  slug, menu, crumb: menu, service, flags: false, title, description, ...extra,
});

export const PAGES = [
  page("", "Ana Sayfa", "",
    "Gelişim Tercüme | Şirinevler, Bahçelievler Yeminli Tercüme Bürosu",
    "Şirinevler'de noter onaylı yeminli tercüme bürosu. Tüm dillerde resmi belge çevirisi, apostil ve iş görüşmelerinde sözlü tercüme. Telefon: 0551 242 14 94.",
    {
      flags: true,
      ogTitle: "Gelişim Tercüme | Şirinevler Yeminli Tercüme Bürosu",
      ogDescription: "Tüm dillerde noter onaylı yeminli tercüme ve iş görüşmelerinde sözlü tercüme. Telefon: 0551 242 14 94",
    }),
  page("hizmetler", "Hizmetler", "",
    "Tercüme Hizmetlerimiz | Gelişim Tercüme",
    "Noter onaylı, hukuki, ticari, teknik, tıbbi ve akademik tercüme; apostil, vize ve kimlik belgeleri. 12 tercüme hizmetimiz tek sayfada.",
    { flags: true }),
  page("noter-onayli-tercume", "Noter Onaylı Tercüme", "Noter Onaylı Tercüme",
    "Noter Onaylı Yeminli Tercüme, Şirinevler | Gelişim Tercüme",
    "Yeminli tercüme ile noter onaylı tercümenin farkı, hangi belgede hangisi gerekir ve işlem nasıl ilerler. Şirinevler'de noter onaylı yeminli tercüme."),
  page("apostil", "Apostil", "Apostil Belge Tasdik",
    "Apostil Nedir, Nereden Alınır? | Gelişim Tercüme",
    "Apostil nedir, hangi belgeye hangi makam verir, e-Apostil ne işe yarar? Şirinevler'de tercüme, noter onayı ve apostil işlemleri tek elden."),
  page("vize-pasaport-tercumesi", "Vize ve Pasaport", "Vize ve Pasaport Çevirisi",
    "Vize ve Pasaport Tercümesi | Gelişim Tercüme",
    "Vize ve pasaport işlemleri için banka dökümü, SGK dökümü, diploma ve kimlik belgesi tercümesi. Randevu tarihinize göre planlanır."),
  page("hukuki-ticari-tercume", "Hukuki ve Ticari", "Hukuki ve Ticari Çeviri",
    "Hukuki ve Ticari Tercüme | Gelişim Tercüme",
    "Mahkeme kararı, sözleşme, vekâletname, ticaret sicil gazetesi ve şirket evrakı için yeminli ve noter onaylı tercüme. Şirinevler, Bahçelievler."),
  page("sozlu-tercume", "Sözlü Çeviri", "Sözlü Çeviri",
    "Sözlü Tercüme ve Tercüman, İstanbul | Gelişim Tercüme",
    "İş toplantısı, genel kurul, fuar, tapu, noter ve duruşmada sözlü tercüman. En az 2 gün önceden haber verin, uygunluğu bildirelim."),
  page("fiyat-ve-sorular", "Fiyat ve Sorular", "Tercüme fiyatı",
    "Tercüme Fiyatı Nasıl Belirlenir? Sık Sorulanlar | Gelişim Tercüme",
    "Tercüme fiyatını ne belirler, noter masrafı dahil mi, ne kadar sürer? Yeminli ve noter onaylı tercümede başlayan fiyatlar ve sık sorulanlar."),
  page("hakkimizda", "Hakkımızda", "",
    "Hakkımızda | Gelişim Tercüme",
    "Gelişim Tercüme, Şirinevler'de yeminli tercümanlarla çalışan bir tercüme bürosu. Belgenizi teslimden noter onayına kadar nasıl takip ettiğimiz."),
  page("iletisim", "İletişim", "",
    "İletişim ve Yol Tarifi, Şirinevler | Gelişim Tercüme",
    "Gelişim Tercüme: Toyak İş Merkezi, Meriç Sk., Şirinevler, Bahçelievler. Telefon ve WhatsApp 0551 242 14 94. Hafta içi 09:00–19:00, Cumartesi 10:00–16:00."),
];
