// Üretici: src/ içindeki sayfa ve parçalardan site/ altındaki HTML'i ve sitemap.xml'i yazar.
// --check: yazmadan karşılaştırır, fark varsa dosya adını basıp 1 ile çıkar.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NAV, PAGES, PRICES, SITE } from "../src/data.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// Satır sonları LF'ye indirilir (git, Windows'ta CRLF verebilir)
const load = (file) => {
  try {
    return readFileSync(join(root, file), "utf8").replace(/\r\n/g, "\n");
  } catch {
    throw new Error(`eksik dosya: ${file}`);
  }
};

export const outPath = (page) => (page.slug ? `${page.slug}/index.html` : "index.html");
export const pageUrl = (page) => (page.slug ? `${SITE.url}${page.slug}/` : SITE.url);
const source = (page) => `src/pages/${page.slug || "index"}.html`;
const attr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// Yer tutucuları doldurur; tek başına satırda duran ve boş kalan yer tutucu satırıyla birlikte düşer.
function fill(file, vars, stack = []) {
  const text = load(file).replace(/\n$/, "");
  return text.replace(/(^\{\{(\w+)\}\}\n)|\{\{([^{}]*)\}\}/gm, (all, line, lineName, inline) => {
    const name = (line ? lineName : inline).trim();
    const nl = line ? "\n" : "";
    if (name.startsWith(">")) {
      const part = `src/partials/${name.slice(1).trim()}.html`;
      if (stack.includes(part)) throw new Error(`${file}: döngüsel parça {{${name}}}`);
      return fill(part, vars, [...stack, part]) + nl;
    }
    if (!Object.hasOwn(vars, name)) throw new Error(`${file}: tanınmayan yer tutucu {{${name}}}`);
    return vars[name] === "" ? "" : vars[name] + nl;
  });
}

const link = (prefix, page, current) =>
  `<a href="${prefix}${page.slug}/"${current ? ' aria-current="page"' : ""}>${page.menu}</a>`;

const breadcrumbs = (page) => {
  const item = (position, name, url) => ({ "@type": "ListItem", position, name, item: url });
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [item(1, PAGES[0].crumb, SITE.url), item(2, page.crumb, pageUrl(page))],
  };
  return `  <script type="application/ld+json">\n  ${JSON.stringify(data, null, 2).replace(/\n/g, "\n  ")}\n  </script>`;
};

export function render(page) {
  const prefix = page.slug ? "../" : "";
  const bySlug = (slug) => {
    const found = PAGES.find((p) => p.slug === slug);
    if (!found) throw new Error(`src/data.mjs: NAV içinde bilinmeyen sayfa: ${slug}`);
    return found;
  };
  const vars = {
    root: prefix,
    home: page.slug ? "../" : "./",
    service: page.service,
    crumb: page.crumb,
    title: attr(page.title),
    description: attr(page.description),
    ogTitle: attr(page.ogTitle ?? page.title),
    ogDescription: attr(page.ogDescription ?? page.description),
    url: pageUrl(page),
    h: page.slug ? "h1" : "h2",
    // Hizmet adı olmayan sayfada düz WhatsApp bağlantısı
    waAttr: page.service ? "data-wa-service" : "data-wa",
    verification: page.slug ? "" : '  <meta name="google-site-verification" content="9c14AarNvXVOwdYu95OG8z9hwZfuH4ILC5LgR5VJBiI">',
    flagsCss: page.flags ? '  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/css/flag-icons.min.css">' : "",
    nav: NAV.map((slug) => "        " + link(prefix, bySlug(slug), slug === page.slug)).join("\n"),
    footerMain: [
      `            <a href="${page.slug ? "../" : "./"}"${page.slug ? "" : ' aria-current="page"'}>${PAGES[0].menu}</a>`,
      ...NAV.map((slug) => "            " + link(prefix, bySlug(slug), slug === page.slug)),
    ].join("\n"),
    footerTopics: PAGES.filter((p) => p.slug && !NAV.includes(p.slug))
      .map((p) => "            " + link(prefix, p, p.slug === page.slug))
      .join("\n"),
    priceRows: PRICES.rows
      .map(([name, common, other]) =>
        `              <tr><th scope="row">${name}</th><td data-label="Yaygın diller">${common}'den</td><td data-label="Diğer diller">${other}'den</td></tr>`)
      .join("\n"),
    priceAsOf: PRICES.asOf,
  };
  vars.jsonld = page.slug ? breadcrumbs(page) : fill("src/partials/jsonld-business.html", vars);

  const part = (name) => fill(`src/partials/${name}.html`, vars);
  const service = page.service ? ` data-service="${attr(page.service)}"` : "";
  return [
    part("head"),
    "<body>",
    part("header"),
    "",
    `  <main${service}>`,
    fill(source(page), vars),
    "  </main>",
    "",
    part("footer"),
    "",
    part("wa-float"),
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

export function renderSitemap() {
  const urls = PAGES.map((p) => `  <url>\n    <loc>${pageUrl(p)}</loc>\n    <lastmod>${SITE.lastmod}</lastmod>\n  </url>\n`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("")}</urlset>\n`;
}

// Üretilecek bütün dosyalar: [site/ içindeki yol, içerik]
export const outputs = () => [...PAGES.map((p) => [outPath(p), render(p)]), ["sitemap.xml", renderSitemap()]];

// Diskteki dosyası kaynakla aynı olmayanların adları
export const stale = () =>
  outputs()
    .filter(([name, text]) => {
      try {
        return load(`site/${name}`) !== text;
      } catch {
        return true;
      }
    })
    .map(([name]) => `site/${name}`);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.includes("--check")) {
      const diff = stale();
      for (const name of diff) console.error("güncel değil: " + name);
      if (diff.length) process.exitCode = 1;
    } else {
      for (const [name, text] of outputs()) {
        const file = join(root, "site", name);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, text);
      }
      console.log(`${PAGES.length} sayfa ve sitemap.xml yazıldı`);
    }
  } catch (err) {
    console.error("HATA: " + err.message);
    process.exitCode = 1;
  }
}
