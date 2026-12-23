// Yapı testi: site/ dosyalarını bağımlılıksız denetler.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { NAV, PAGES, SITE } from "../src/data.mjs";
import { outPath, pageUrl, stale } from "./build.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fail = (msg) => {
  console.error("FAIL: " + msg);
  process.exitCode = 1;
};
const read = (name) => {
  try {
    return readFileSync(join(root, "site", name), "utf8").replace(/\r\n/g, "\n");
  } catch {
    fail(`site/${name} okunamadı`);
    return "";
  }
};
const onDisk = (p) => existsSync(join(root, "site", p));
const count = (text, re) => (text.match(re) || []).length;

const pages = PAGES.map((p) => ({ ...p, file: outPath(p), html: read(outPath(p)) }));
const bySlug = Object.fromEntries(pages.map((p) => [p.slug, p]));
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
const HOME_ROWS = ["Noter Onaylı Tercüme", "Apostil Belge Tasdik", "Vize ve Pasaport Çevirisi", "Hukuki ve Ticari Çeviri"];
const ADDR = "Şirinevler Mah., Meriç Sk., Toyak İş Merkezi, Kat: 4 İç Kapı No: 407, Bahçelievler, İstanbul";
const NAME = "Alp Erdoğan RODOPLU";
const DELIVERY = "4 ve üzeri belgede İstanbul içi teslimat bizden";
const PLACE_ID = "ChIJM8biBNKjyhQRgI9v9eZ4KHo", FEATURE = "0x14caa3d204e2c633%3A0x7a2878e6f56f8f80";

// Yasak ifadeler (üretilen her HTML, css, js ve paylaşım görseli)
const ogHtml = readFileSync(join(root, "tools", "og-image.html"), "utf8");
for (const [name, text] of [...pages.map((p) => [p.file, p.html]), ["styles.css", css], ["script.js", js]]) {
  if (/184|tebligat/i.test(text)) fail(`${name} içinde yasak ifade (184 / tebligat)`);
  if (/simultane/i.test(text)) fail(`${name} içinde "simultane" geçiyor`);
  if (/7\/24|7 gün 24 saat|24 saat/i.test(text)) fail(`${name} içinde 7/24 ifadesi var`);
  if (/\bKDV\b/i.test(text)) fail(`${name} içinde "KDV" geçiyor`);
}
if (/7\/24|7 gün 24 saat|24 saat/i.test(ogHtml)) fail("og-image.html içinde 7/24 ifadesi var");

const ids = Object.fromEntries(pages.map((p) => [p.file, new Set([...p.html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))]));
const titles = new Set(), descriptions = new Set();
const embeds = [];

// Her sayfanın ortak kuralları
for (const page of pages) {
  const { html, file, slug } = page;
  const bad = (msg) => fail(`${file}: ${msg}`);
  const prefix = slug ? "../" : "";
  const meta = (re) => (html.match(re) || [])[1];

  const h1 = count(html, /<h1[\s>]/g);
  if (h1 !== 1) bad(`<h1 sayısı ${h1}, beklenen 1`);
  const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
  if (levels.some((level, i) => i > 0 && level > levels[i - 1] + 1)) bad("başlık düzeyi atlıyor: " + levels.join(""));

  const title = meta(/<title>([^<]*)<\/title>/);
  const description = meta(/<meta name="description" content="([^"]*)"/);
  if (!title || titles.has(title)) bad("<title> yok ya da başka sayfayla aynı");
  if (!description || descriptions.has(description)) bad("description yok ya da başka sayfayla aynı");
  titles.add(title);
  descriptions.add(description);

  const url = pageUrl(page);
  if (meta(/<link rel="canonical" href="([^"]*)">/) !== url) bad(`canonical ${url} değil`);
  const og = (p) => meta(new RegExp(`<meta property="${p}" content="([^"]*)"`));
  for (const p of ["og:title", "og:description", "og:url", "og:type", "og:locale", "og:image"]) {
    if (!og(p)) bad(`meta ${p} yok`);
  }
  if (og("og:url") !== url) bad(`og:url ${url} değil`);
  if (og("og:type") !== "website") bad("og:type website değil");
  if (!og("og:image")?.startsWith(SITE.url)) bad("og:image kanonik adresle başlamıyor");
  if (slug && (og("og:title") !== title || og("og:description") !== description)) bad("og:title / og:description sayfayla aynı değil");
  if (/noindex|nofollow/i.test(html)) bad("noindex/nofollow kaldı; arama motorları indekslemeli");

  // Satır etiketleri, satır içi stil/betik, tek referanslar
  const lines = html.split("\n").map((l) => l.trim().toLowerCase());
  for (const tag of ["<!doctype html>", '<html lang="tr">', "<head>", "</head>", "<body>", "</body>", "</html>"]) {
    const n = lines.filter((l) => l === tag).length;
    if (n !== 1) bad(`satır etiketi ${tag} ${n} kez, beklenen 1`);
  }
  if (/<style[\s>]|\sstyle="/i.test(html)) bad("satır içi stil var");
  if (/\son[a-z]+="/i.test(html)) bad("satır içi olay betiği var");
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (m[2].trim() !== "" && !/type="application\/ld\+json"/.test(m[1])) bad("satır içi <script> gövdesi var");
  }
  const refs = (re) => count(html, re);
  if (refs(/href="(?:\.\.\/)?styles\.css"/g) !== 1 || !html.includes(`href="${prefix}styles.css"`)) bad("tek ve doğru styles.css referansı yok");
  if (refs(/src="(?:\.\.\/)?script\.js"/g) !== 1 || !html.includes(`src="${prefix}script.js"`)) bad("tek ve doğru script.js referansı yok");
  if (!html.includes(`href="${prefix}favicon-32.png"`)) bad("favicon-32.png linki yok");
  if (!html.includes(`rel="apple-touch-icon" href="${prefix}apple-touch-icon.png"`)) bad("apple-touch-icon linki yok");
  if (html.includes("flag-icons.min.css") !== html.includes('class="fi fi-')) bad("bayrak CSS'i yalnız bayraklı sayfada olmalı");

  const leftovers = html.match(/\{\{[^{}]*\}\}/g) || [];
  if (leftovers.length) bad(`doldurulmamış yer tutucu: ${leftovers[0]}`);

  // İletişim bilgisi
  if (!/05512421494|0551 242 14 94/.test(html)) bad("telefon numarası (0551 242 14 94) yok");
  if ((html.match(/data-address>([^<]*)</g) || []).some((m) => !m.includes(ADDR))) bad("görünen adres WhatsApp/Google adresiyle aynı değil");
  for (const word of ["5XX", "firmaadi"]) if (html.includes(word)) bad(`yer tutucu kalmış: ${word}`);
  for (const m of html.matchAll(/<a\b[^>]*\sdata-wa-service[^>]*>/g)) {
    if (!/href="https:\/\/wa\.me\/905512421494[?"]/.test(m[0])) bad("data-wa-service bağlantısının yazılı href'i wa.me numarası değil: " + m[0]);
  }
  if (/data-wa-service/.test(html) && !/data-service="[^"]+"/.test(html)) bad("data-wa-service var ama data-service yok");

  // Bağlantılar ve görseller
  for (const m of html.matchAll(/\bhref="([^"]*)"/g)) {
    const href = m[1];
    if (/^(?:https?:|tel:|mailto:)/.test(href)) continue;
    const [path, hash] = href.split("#");
    let target = path ? posix.join(posix.dirname(file), path) : file;
    if (target === "./" || target === ".") target = "index.html";
    else if (target.endsWith("/")) target += "index.html";
    if (target.startsWith("..") || path.startsWith("/") || !onDisk(target)) bad(`site içi bağlantı boşa gidiyor: ${href}`);
    else if (hash !== undefined && !ids[target]?.has(hash)) bad(`href="${href}" için hedef id yok`);
  }
  for (const m of html.matchAll(/<img\b[^>]*\bsrc="([^"]*)"/g)) {
    const src = m[1];
    if (/^(?:[a-z]+:)?\/\//i.test(src) || src.startsWith("/")) bad(`<img src> göreli değil: ${src}`);
    else if (!onDisk(posix.join(posix.dirname(file), src))) bad(`<img src> diskte yok: ${src}`);
  }
  if (html.includes("images.unsplash.com")) bad("images.unsplash.com geçiyor");

  const allowedHosts = ["fonts.googleapis.com", "fonts.gstatic.com", "wa.me", "gelisimtercume.com.tr", "www.google.com", "cdn.jsdelivr.net"];
  // Resmi kaynaklar yalnız tıklanan bağlantı olabilir, sayfaya yüklenen kaynak olamaz
  const officialHosts = ["www.eapostil.gov.tr", "www.hcch.net", "higm.adalet.gov.tr"];
  const outside = html.replace(/<a\b[^>]*\bhref="(https:\/\/[^"]+)"/g, (all, url) => (officialHosts.includes(new URL(url).hostname) ? "<a" : all));
  for (const m of outside.matchAll(/\b(?:href|src)="(https?:\/\/[^"]+)"/g)) {
    if (!allowedHosts.includes(new URL(m[1]).hostname)) bad(`izin verilmeyen dış kaynak: ${m[1]}`);
  }
  for (const m of html.matchAll(/<span\b[^>]*\bdir="rtl"[^>]*>/g)) {
    if (!/\blang="[^"]+"/.test(m[0])) bad(`dir="rtl" span'inde lang yok: ${m[0]}`);
  }

  // Menü, alt bilgi
  const menu = (html.match(/<nav class="nav" id="menu"[^>]*>([\s\S]*?)<\/nav>/) || [])[1] || "";
  const items = [...menu.matchAll(/<a href="([^"]*)"([^>]*)>/g)];
  const expected = NAV.map((s) => `${prefix}${s}/`);
  if (JSON.stringify(items.map((m) => m[1])) !== JSON.stringify(expected)) bad("menü maddeleri NAV sırasında değil");
  const current = items.filter((m) => m[2].includes('aria-current="page"'));
  if (current.length !== (NAV.includes(slug) ? 1 : 0)) bad(`menüde aria-current sayısı ${current.length}`);
  else if (current.length && current[0][1] !== `${prefix}${slug}/`) bad("aria-current yanlış maddede");
  const footer = (html.match(/<footer[\s\S]*<\/footer>/) || [""])[0];
  for (const other of PAGES) {
    const href = other.slug ? `${prefix}${other.slug}/` : slug ? "../" : "./";
    if (!footer.includes(`href="${href}"`)) bad(`alt bilgide ${href} bağlantısı yok`);
  }
  if (!html.includes("topbar__strip")) bad("topbar__strip yok");

  // Ad: her geçtiği yerde data-person
  const noLd = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "");
  const names = noLd.split(NAME).length - 1;
  const tagged = count(noLd, new RegExp("<[^>]* data-person[^>]*>" + NAME, "g"));
  if (names < (slug ? 2 : 3)) bad(`"${NAME}" ${names} kez geçiyor`);
  if (tagged !== names) bad(`"${NAME}" geçen ${names} yerin yalnızca ${tagged} tanesi data-person taşıyor`);

  // Logo
  const frLinks = [...html.matchAll(/<link rel="stylesheet" href="([^"]*family=Fraunces[^"]*)"/g)];
  if (frLinks.length !== 1 || !/[?&]text=/.test(frLinks[0][1])) bad("Fraunces için text= alt kümeli tek stylesheet bağlantısı yok");
  const brands = [...html.matchAll(/<a class="brand[^"]*"[^>]*>[\s\S]*?<\/a>/g)];
  if (brands.length !== 2) bad(`class="brand" bağlantı sayısı ${brands.length}, beklenen 2`);
  for (const b of brands) {
    if (!b[0].includes('<span class="brand__name">Gelişim</span>')) bad("brand__name Gelişim yok");
    if (!b[0].includes('<span class="brand__type">TERCÜME</span>')) bad("brand__type TERCÜME yok");
  }

  // Eski tasarımdan kalmaması gerekenler
  for (const cls of ["service__badge", "oral__icon", "service__icon", "brand__dot", "hero__actions", "badge-247"]) {
    if (html.includes(cls)) bad(`${cls} hâlâ geçiyor`);
  }
  if (html.includes("TR ⇄")) bad('"TR ⇄" metni kalmış');
  if (/class="hours"/.test(html)) bad('class="hours" var');
  if (html.includes("photo-1742112125567")) bad("eski sözlü çeviri fotoğrafı hâlâ var");

  // Bayrak çiftleri
  const pairs = [...html.matchAll(/<span class="service__pair"[^>]*>([\s\S]*?)<\/span>\s*<\/span>/g)];
  const pairCount = count(html, /class="service__pair"/g);
  const wantPairs = slug === "hizmetler" ? 12 : slug === "" ? 4 : 0;
  if (pairCount !== wantPairs || pairs.length !== wantPairs) bad(`service__pair sayısı ${pairCount}/${pairs.length}, beklenen ${wantPairs}`);
  for (const m of pairs) {
    const flags = [...m[0].matchAll(/class="fi fi-([a-z]{2})"/g)].map((x) => x[1]);
    if (flags.length !== 2) bad(`service__pair içinde ${flags.length} bayrak: ${m[0]}`);
    else if (flags[0] !== "tr") bad(`ilk bayrak fi-tr değil: ${m[0]}`);
    if (!/aria-label="[^"]+"/.test(m[0])) bad(`service__pair aria-label yok: ${m[0]}`);
  }

  // Hizmet satırları ve sözlü çeviri kartları
  const rows = [...html.matchAll(/<article class="service"[^>]*data-service="([^"]*)"/g)].map((m) => m[1]);
  const wantRows = slug === "hizmetler" ? SERVICES : slug === "" ? HOME_ROWS : [];
  if (count(html, /<article class="service"/g) !== wantRows.length || JSON.stringify(rows) !== JSON.stringify(wantRows)) {
    bad("hizmet satırları veya sırası yanlış: " + JSON.stringify(rows));
  }
  const tiles = count(html, /class="oral__tile"/g);
  const wantTiles = slug === "sozlu-tercume" ? 12 : slug === "" ? 3 : 0;
  if (tiles !== wantTiles) bad(`oral__tile sayısı ${tiles}, beklenen ${wantTiles}`);

  // Haritalar: işletmenin Google kaydı, bina araması değil
  const mapUrls = [...html.matchAll(/(?:src|href)="(https:\/\/www\.google\.com\/maps[^"]*)"/g)].map((m) => m[1]);
  const [wantMaps, wantEmbeds, wantDirs] = slug === "" ? [5, 2, 2] : slug === "iletisim" ? [2, 1, 1] : [0, 0, 0];
  if (mapUrls.length !== wantMaps) bad(`harita adresi sayısı ${mapUrls.length}, beklenen ${wantMaps}`);
  for (const u of mapUrls) if (!u.includes(PLACE_ID) && !u.includes(FEATURE)) bad("harita adresi işletme kaydını göstermiyor: " + u.slice(0, 80));
  if (count(html, /maps\/embed\?pb=/g) !== wantEmbeds) bad(`gömülü harita sayısı ${wantEmbeds} olmalı`);
  if (count(html, /maps\/dir\/\?api=1/g) !== wantDirs) bad(`'Yol tarifi' bağlantısı sayısı ${wantDirs} olmalı`);
  embeds.push(...mapUrls.filter((u) => u.includes("maps/embed")));

  if (slug === "" || slug === "iletisim") {
    for (const s of ["Hafta içi 09:00–19:00", "Cumartesi 10:00–16:00", "Pazar kapalı"]) {
      if (!html.includes(s)) bad(`çalışma saati eksik: ${s}`);
    }
    if (!html.includes("contact__panel")) bad("contact__panel yok");
    if (!html.includes("Toyak")) bad("adres (Toyak) yok");
  }
  if (["", "hizmetler", "fiyat-ve-sorular"].includes(slug) && !html.includes(DELIVERY)) bad(`"${DELIVERY}" yok`);

  // Search Console etiketi ve JSON-LD
  const gsv = html.match(/<meta name="google-site-verification" content="([^"]+)">/g) || [];
  if (slug ? gsv.length : gsv.length !== 1 || !gsv[0].includes("9c14AarNvXVOwdYu95OG8z9hwZfuH4ILC5LgR5VJBiI")) {
    bad("Search Console doğrulama etiketi yalnız ana sayfada, tek ve doğru olmalı");
  }
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (ld.length !== 1) bad(`JSON-LD sayısı ${ld.length}, beklenen 1`);
  else {
    try {
      const j = JSON.parse(ld[0][1]);
      if (!slug) {
        if (j["@type"] !== "ProfessionalService") bad("JSON-LD @type ProfessionalService değil");
        if (j["@id"] !== SITE.url + "#buro") bad("JSON-LD @id yanlış");
        if (j.telephone !== "+90-551-242-14-94") bad("JSON-LD telephone yanlış");
        if (!j.hasMap?.includes(PLACE_ID)) bad("JSON-LD hasMap yok");
      } else {
        const got = j.itemListElement?.map((x) => x.item);
        if (j["@type"] !== "BreadcrumbList" || JSON.stringify(got) !== JSON.stringify([SITE.url, url])) bad("BreadcrumbList yanlış");
      }
    } catch (e) {
      bad("JSON-LD JSON.parse hatası: " + e.message);
    }
  }
}
if (embeds.length !== 3) fail(`toplam gömülü harita ${embeds.length}, beklenen 3`);

// Ana sayfa: Google'da çıkan sayfa; başlık, açıklama ve h1 değişmez
const home = bySlug[""].html;
if (!home.includes("<title>Gelişim Tercüme | Şirinevler, Bahçelievler Yeminli Tercüme Bürosu</title>")) fail("ana sayfa <title> değişmiş");
if (!home.includes(`<meta name="description" content="Şirinevler'de noter onaylı yeminli tercüme bürosu. Tüm dillerde resmi belge çevirisi, apostil ve iş görüşmelerinde sözlü tercüme. Telefon: 0551 242 14 94.">`)) fail("ana sayfa description değişmiş");
if (!home.includes("<h1><mark>Tüm dillerde</mark> noter onaylı yeminli tercüme</h1>")) fail("ana sayfa <h1> değişmiş");
for (const s of SERVICES) if (!home.includes(s)) fail(`ana sayfada hizmet adı yok: ${s}`);
for (const id of ["sozlu-ceviri", "hizmetler", "hakkimizda", "iletisim"]) {
  if (!ids["index.html"].has(id)) fail(`ana sayfada id="${id}" yok`);
}
for (const cls of ["hero__card", "hero__map-link"]) if (!home.includes(cls)) fail(`ana sayfada ${cls} yok`);
const heroStart = home.indexOf('id="top"');
const heroEnd = home.indexOf('class="langs"');
const hero = home.slice(heroStart, heroEnd);
if (heroStart < 0 || heroEnd < heroStart) fail("giriş bölümü sınırları bulunamadı");
if (!hero.includes("data-address")) fail("giriş bölümünde data-address yok");
if (!hero.includes("maps/search/?api=1")) fail("giriş bölümünde maps/search/?api=1 yok");

// Ortak dosyalar
for (const word of ["5XX", "firmaadi"]) if (js.includes(word)) fail(`script.js içinde yer tutucu kalmış: ${word}`);
if (!js.includes(ADDR)) fail("script.js adresi WhatsApp/Google adresiyle aynı değil");
if (!js.includes(`person: "${NAME}"`)) fail("script.js SITE.person eksik veya ad yanlış");
if (!js.includes("[data-person]")) fail("script.js [data-person] alanlarını doldurmuyor");
for (const cls of ["service__badge", "oral__icon", "service__icon", "brand__dot", "hero__actions", "badge-247"]) {
  if (css.includes(cls)) fail(`styles.css içinde ${cls} hâlâ geçiyor`);
}
if (!/\.brand__name\s*\{[^}]*Fraunces/.test(css)) fail(".brand__name kuralı Fraunces içermiyor");
for (const f of ["og.png", "favicon-32.png", "apple-touch-icon.png", "robots.txt", "sitemap.xml"]) {
  if (!onDisk(f)) fail(`site/${f} yok`);
}
const locs = [...read("sitemap.xml").matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
if (locs.length !== 10 || JSON.stringify(locs) !== JSON.stringify(PAGES.map(pageUrl))) fail(`sitemap.xml 10 sayfayı listelemiyor (${locs.length} loc)`);

// Üretilen dosyalar kaynakla aynı olmalı (build --check)
try {
  for (const name of stale()) fail(`${name} güncel değil; node tools/build.mjs çalıştırın`);
} catch (e) {
  fail("üretici hatası: " + e.message);
}

if (!process.exitCode) console.log("OK");
