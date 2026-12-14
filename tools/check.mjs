// Yapı testi: site/ dosyalarını bağımlılıksız denetler.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fail = (msg) => {
  console.error("FAIL: " + msg);
  process.exitCode = 1;
};
const read = (name) => {
  try {
    return readFileSync(join(root, "site", name), "utf8");
  } catch {
    fail(`site/${name} okunamadı`);
    return "";
  }
};

const html = read("index.html");
const css = read("styles.css");
const js = read("script.js");

const SERVICES = [
  "Noter Onaylı Tercüme",
  "Apostil Belge Tasdik",
  "Vize ve Pasaport Çevirisi",
  "Kimlik Kartı ve Ehliyet Çevirisi",
  "Acil Çeviri",
  "Hukuki Çeviri",
  "Ticari Çeviri",
  "Teknik Tercüme",
  "Tıbbi Çeviri",
  "Akademik Çeviri",
  "Website Çevirisi",
  "Edebi Çeviri",
];

// 12 hizmet, doğru sırada
const articleCount = (html.match(/<article class="service"/g) || []).length;
if (articleCount !== 12) fail(`<article class="service" sayısı ${articleCount}, beklenen 12`);
const found = [...html.matchAll(/<article class="service"[^>]*data-service="([^"]*)"/g)].map((m) => m[1]);
if (JSON.stringify(found) !== JSON.stringify(SERVICES)) {
  fail("data-service değerleri veya sırası yanlış: " + JSON.stringify(found));
}

// Yasak ifadeler
for (const [name, text] of [["index.html", html], ["styles.css", css], ["script.js", js]]) {
  if (/184|tebligat/i.test(text)) fail(`${name} içinde yasak ifade (184 / tebligat)`);
  if (/simultane/i.test(text)) fail(`${name} içinde "simultane" geçiyor`);
}

// Tek h1
const h1 = (html.match(/<h1[\s>]/g) || []).length;
if (h1 !== 1) fail(`<h1 sayısı ${h1}, beklenen 1`);

// Bölüm id'leri ve çapa hedefleri
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
for (const id of ["sozlu-ceviri", "hizmetler", "hakkimizda", "iletisim"]) {
  if (!ids.has(id)) fail(`id="${id}" yok`);
}
for (const m of html.matchAll(/href="#([^"]+)"/g)) {
  if (!ids.has(m[1])) fail(`href="#${m[1]}" için hedef id yok`);
}

// Menüde sözlü çeviri bağlantısı
if (!html.includes(`href="#sozlu-ceviri"`)) fail(`menüde href="#sozlu-ceviri" yok`);

// Fotoğraf yer tutucuları doldurulmuş olmalı
const leftovers = html.match(/{{(?:photo|alt):[^}]*}}/g) || [];
if (leftovers.length) fail(`doldurulmamış yer tutucu: ${leftovers.length} adet (ör. ${leftovers[0]})`);

// Gerçek iletişim bilgisi
if (!/05512421494|0551 242 14 94/.test(html)) fail("telefon numarası (0551 242 14 94) html içinde yok");
if (!html.includes("Toyak")) fail("adres (Toyak) html içinde yok");
const ADDR = "Şirinevler Mah., Meriç Sk., Toyak İş Merkezi, Kat: 4 İç Kapı No: 407, Bahçelievler, İstanbul";
if ((html.match(/data-address>([^<]*)</g) || []).some((m) => !m.includes(ADDR))) fail("görünen adres WhatsApp/Google adresiyle aynı değil");
if (!js.includes(ADDR)) fail("script.js adresi WhatsApp/Google adresiyle aynı değil");
for (const bad of ["5XX", "firmaadi"]) {
  for (const [name, text] of [["index.html", html], ["script.js", js]]) {
    if (text.includes(bad)) fail(`${name} içinde yer tutucu kalmış: ${bad}`);
  }
}

// Yedi satır etiketi, her biri kendi satırında, tam birer kez
const lines = html.split(/\r?\n/).map((l) => l.trim());
for (const tag of ["<!doctype html>", '<html lang="tr">', "<head>", "</head>", "<body>", "</body>", "</html>"]) {
  const n = lines.filter((l) => l.toLowerCase() === tag.toLowerCase()).length;
  if (n !== 1) fail(`satır etiketi ${tag} ${n} kez, beklenen 1`);
}

// Satır içi stil/script yok; tam birer referans
if (/<style[\s>]/i.test(html)) fail("index.html içinde <style var");
for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if (m[2].trim() !== "" && !/type="application\/ld\+json"/.test(m[1])) fail("index.html içinde satır içi <script> gövdesi var");
}
const cssRefs = (html.match(/href="styles\.css"/g) || []).length;
const jsRefs = (html.match(/src="script\.js"/g) || []).length;
if (cssRefs !== 1) fail(`styles.css referansı ${cssRefs}, beklenen 1`);
if (jsRefs !== 1) fail(`script.js referansı ${jsRefs}, beklenen 1`);

// Dış kaynaklar
const allowedHosts = ["fonts.googleapis.com", "fonts.gstatic.com", "wa.me", "gelisimtercume.com.tr", "www.google.com", "cdn.jsdelivr.net"];
for (const m of html.matchAll(/\b(?:href|src)="(https?:\/\/[^"]+)"/g)) {
  const host = new URL(m[1]).hostname;
  if (!allowedHosts.includes(host)) fail(`izin verilmeyen dış kaynak: ${m[1]}`);
}

// RTL span'lerinde lang
for (const m of html.matchAll(/<span\b[^>]*\bdir="rtl"[^>]*>/g)) {
  if (!/\blang="[^"]+"/.test(m[0])) fail(`dir="rtl" span'inde lang yok: ${m[0]}`);
}

// Geri bildirim 2: ikon rozetleri, sözlü çeviri ikonları, bayraklar, iletişim paneli
for (const cls of ["service__badge", "oral__icon", "service__icon"]) {
  if (html.includes(cls) || css.includes(cls)) fail(`${cls} hâlâ geçiyor`);
}
if (html.includes("TR ⇄")) fail('html içinde "TR ⇄" metni kalmış');
const pairs = [...html.matchAll(/<span class="service__pair"[^>]*>([\s\S]*?)<\/span>\s*<\/span>/g)];
const pairCount = (html.match(/class="service__pair"/g) || []).length;
if (pairCount !== 12 || pairs.length !== 12) fail(`service__pair sayısı ${pairCount}/${pairs.length}, beklenen 12`);
for (const m of pairs) {
  const flags = [...m[0].matchAll(/class="fi fi-([a-z]{2})"/g)].map((x) => x[1]);
  if (flags.length !== 2) fail(`service__pair içinde ${flags.length} bayrak, beklenen 2: ${m[0]}`);
  else if (flags[0] !== "tr") fail(`ilk bayrak fi-tr değil: ${m[0]}`);
  if (!/aria-label="[^"]+"/.test(m[0])) fail(`service__pair aria-label yok: ${m[0]}`);
}
if (/class="hours"/.test(html)) fail('class="hours" html içinde var');
if (!html.includes("contact__panel")) fail("contact__panel yok");

// Geri bildirim 3: ad, şerit, kartvizit, sözlü çeviri
const NAME = "Alp Erdoğan RODOPLU";
const htmlNoLd = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, "");
const nameCount = htmlNoLd.split(NAME).length - 1;
const nameTagged = (htmlNoLd.match(new RegExp("<[^>]* data-person[^>]*>" + NAME, "g")) || []).length;
if (nameCount < 3) fail(`"${NAME}" ${nameCount} kez geçiyor, en az 3 beklenen`);
if (nameTagged !== nameCount) fail(`"${NAME}" geçen ${nameCount} yerin yalnızca ${nameTagged} tanesi data-person taşıyor`);
if (!js.includes(`person: "${NAME}"`)) fail("script.js SITE.person eksik veya ad yanlış");
if (!js.includes("[data-person]")) fail("script.js [data-person] alanlarını doldurmuyor");
for (const cls of ["topbar__strip", "hero__card", "hero__map-link"]) {
  if (!html.includes(cls)) fail(`html içinde ${cls} yok`);
}
if (html.includes("hero__actions") || css.includes("hero__actions")) fail("hero__actions hâlâ geçiyor");
const heroStart = html.indexOf('id="top"');
const heroEnd = html.indexOf('class="langs"');
const hero = html.slice(heroStart, heroEnd);
if (heroStart < 0 || heroEnd < heroStart) fail("giriş bölümü sınırları bulunamadı");
if (!hero.includes("data-address")) fail("giriş bölümünde data-address yok");
if (!hero.includes("maps/search/?api=1")) fail("giriş bölümünde maps/search/?api=1 yok");
const tiles = (html.match(/class="oral__tile"/g) || []).length;
if (tiles !== 12) fail(`oral__tile sayısı ${tiles}, beklenen 12`);
if (html.includes("photo-1742112125567")) fail("eski sözlü çeviri fotoğrafı hâlâ var");
// Yayın hazırlığı
const SITE = "https://gelisimtercume.com.tr/";
const onDisk = (p) => existsSync(join(root, "site", p));
if (!/<title>[^<]*Şirinevler[^<]*<\/title>/.test(html)) fail("<title> içinde Şirinevler yok");
if (html.includes("images.unsplash.com")) fail("images.unsplash.com html içinde geçiyor");
const imgSrcs = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]*)"/g)].map((m) => m[1]);
if (imgSrcs.length !== 13) fail(`<img> sayısı ${imgSrcs.length}, beklenen 13`);
for (const s of imgSrcs) {
  if (/^(?:[a-z]+:)?\/\//i.test(s) || s.startsWith("/")) fail(`<img src> göreli değil: ${s}`);
  else if (!onDisk(s)) fail(`<img src> diskte yok: site/${s}`);
}
if (!/<link rel="canonical" href="https:\/\/gelisimtercume\.com\.tr\/">/.test(html)) fail("link[rel=canonical] yok veya yanlış");
const og = (p) => (html.match(new RegExp(`<meta property="${p}" content="([^"]*)"`)) || [])[1];
for (const p of ["og:title", "og:description", "og:url", "og:type", "og:locale", "og:image"]) {
  if (!og(p)) fail(`meta ${p} yok`);
}
if (og("og:image") && !og("og:image").startsWith(SITE)) fail("og:image kanonik adresle başlamıyor");
if (og("og:url") && !og("og:url").startsWith(SITE)) fail("og:url kanonik adresle başlamıyor");
if (!onDisk("og.png")) fail("site/og.png yok");
for (const f of ["favicon-32.png", "apple-touch-icon.png", "robots.txt", "sitemap.xml"]) {
  if (!onDisk(f)) fail(`site/${f} yok`);
}
if (!/<link rel="icon"[^>]*href="favicon-32\.png"/.test(html)) fail("favicon-32.png linki yok");
if (!/<link rel="apple-touch-icon"[^>]*href="apple-touch-icon\.png"/.test(html)) fail("apple-touch-icon linki yok");
const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
if (ld.length !== 1) fail(`JSON-LD sayısı ${ld.length}, beklenen 1`);
else {
  try {
    const j = JSON.parse(ld[0][1]);
    if (j["@type"] !== "ProfessionalService") fail("JSON-LD @type ProfessionalService değil");
    if (j.telephone !== "+90-551-242-14-94") fail("JSON-LD telephone yanlış");
  } catch (e) {
    fail("JSON-LD JSON.parse hatası: " + e.message);
  }
}
if (/noindex|nofollow/i.test(html)) fail("noindex/nofollow kaldı; site yayında, arama motorları indekslemeli");
// Haritalar: işletmenin Google kaydı (place ID / harita kimliği), bina araması değil
const PLACE_ID = "ChIJM8biBNKjyhQRgI9v9eZ4KHo", FEATURE = "0x14caa3d204e2c633%3A0x7a2878e6f56f8f80";
const mapUrls = [...html.matchAll(/(?:src|href)="(https:\/\/www\.google\.com\/maps[^"]*)"/g)].map((m) => m[1]);
if (mapUrls.length !== 5) fail(`harita adresi sayısı ${mapUrls.length}, beklenen 5`);
for (const u of mapUrls) if (!u.includes(PLACE_ID) && !u.includes(FEATURE)) fail("harita adresi işletme kaydını göstermiyor: " + u.slice(0, 80));
if ((html.match(/maps\/embed\?pb=/g) || []).length !== 2) fail("iki gömülü harita maps/embed?pb= ile olmalı");
if ((html.match(/maps\/dir\/\?api=1/g) || []).length !== 2) fail("iki 'Yol tarifi' bağlantısı maps/dir/?api=1 olmalı");
if (!html.includes('"hasMap": "https://www.google.com/maps/search/?api=1&query=Geli%C5%9Fim%20Terc%C3%BCme&query_place_id=ChIJM8biBNKjyhQRgI9v9eZ4KHo"')) fail("JSON-LD hasMap yok");
// 7/24 yazılmaz; sitede ofisin çalışma saatleri yazar
const ogHtml = readFileSync(new URL("./og-image.html", import.meta.url), "utf8");
for (const [name, text] of [["index.html", html], ["og-image.html", ogHtml]]) {
  if (/7\/24|7 gün 24 saat|24 saat/i.test(text)) fail(`${name} içinde 7/24 ifadesi var`);
}
if (/badge-247/.test(html + css)) fail("7/24 rozeti (badge-247) kaldırılmadı");
for (const s of ["Hafta içi 09:00–19:00", "Cumartesi 10:00–16:00", "Pazar kapalı"]) {
  if (!html.includes(s)) fail(`çalışma saati eksik: ${s}`);
}
const gsv = html.match(/<meta name="google-site-verification" content="([^"]+)">/g) || [];
if (gsv.length !== 1 || !gsv[0].includes("9c14AarNvXVOwdYu95OG8z9hwZfuH4ILC5LgR5VJBiI")) fail("Search Console doğrulama etiketi tek ve doğru değil");

// Logo: Fraunces alt kümesi + tek tip marka bağlantısı
const frLinks = [...html.matchAll(/<link rel="stylesheet" href="([^"]*family=Fraunces[^"]*)"/g)];
if (frLinks.length !== 1 || !/[?&]text=/.test(frLinks[0][1])) fail("Fraunces için text= alt kümeli tek stylesheet bağlantısı yok");
const brands = [...html.matchAll(/<a class="brand[^"]*"[^>]*>[\s\S]*?<\/a>/g)];
if (brands.length !== 2) fail(`class="brand" bağlantı sayısı ${brands.length}, beklenen 2`);
for (const b of brands) {
  if (!b[0].includes('<span class="brand__name">Gelişim</span>')) fail("brand__name Gelişim yok");
  if (!b[0].includes('<span class="brand__type">TERCÜME</span>')) fail("brand__type TERCÜME yok");
}
if (html.includes("brand__dot") || css.includes("brand__dot")) fail("brand__dot kaldı");
if (!/\.brand__name\s*\{[^}]*Fraunces/.test(css)) fail(".brand__name kuralı Fraunces içermiyor");

if (!process.exitCode) console.log("OK");
