#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const SITE = "https://www.anselbi.com";
const LANGS = ["zh-tw", "zh-cn", "en", "ja", "ko"];

const LANG_LABELS = {
  "zh-tw": "繁中",
  "zh-cn": "簡中",
  en: "EN",
  ja: "日本語",
  ko: "한국어",
};

const OG_LOCALES = {
  "zh-tw": "zh_TW",
  "zh-cn": "zh_CN",
  en: "en_US",
  ja: "ja_JP",
  ko: "ko_KR",
};
const homeContent = require("../content/home");
const privacyContent = require("../content/privacy");
const homeCss = fs.readFileSync(path.join(ROOT, "assets/home.css"), "utf8");
const homeJs = fs.readFileSync(path.join(ROOT, "assets/home.js"), "utf8");
const privacyCss = fs.readFileSync(path.join(ROOT, "assets/privacy.css"), "utf8");

const aiosIconPath = path.join(ROOT, "images/AIOS_icon.png");
const aiosIconSrc = `/images/AIOS_icon.png?v=${crypto
  .createHash("md5")
  .update(fs.readFileSync(aiosIconPath))
  .digest("hex")
  .slice(0, 8)}`;
const rubyIconPath = path.join(ROOT, "images/RubyDays_icon.png");
const rubyIconSrc = `/images/RubyDays_icon.png?v=${crypto
  .createHash("md5")
  .update(fs.readFileSync(rubyIconPath))
  .digest("hex")
  .slice(0, 8)}`;
const portraitPath = path.join(ROOT, "images/ansel_portrait.jpg");
const portraitSrc = `/images/ansel_portrait.jpg?v=${crypto
  .createHash("md5")
  .update(fs.readFileSync(portraitPath))
  .digest("hex")
  .slice(0, 8)}`;

function assetSrc(rel) {
  const hash = crypto.createHash("md5").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex").slice(0, 8);
  return `/${rel}?v=${hash}`;
}

const faviconHead = `    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">`;

const CF_ANALYTICS_TOKEN = (() => {
  const fromEnv = process.env.CF_WEB_ANALYTICS_TOKEN?.trim();
  if (fromEnv) return fromEnv;
  const tokenPath = path.join(ROOT, ".cf-analytics-token");
  if (fs.existsSync(tokenPath)) return fs.readFileSync(tokenPath, "utf8").trim();
  return "";
})();

const analyticsHead = CF_ANALYTICS_TOKEN
  ? `    <!-- Cloudflare Web Analytics -->
    <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: CF_ANALYTICS_TOKEN })}'></script>`
  : "";

function esc(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stickerStoreBadge(appId) {
  if (!appId) return "";
  return `<div class="store-badge"><a href="https://apps.apple.com/app/id${esc(appId)}" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" alt="App Store" width="120" height="40"></a></div>`;
}

function hreflangTags(currentLang, pageType) {
  const paths =
    pageType === "home"
      ? LANGS.map((lang) => ({ lang, href: `${SITE}${homeContent[lang].path}` }))
      : LANGS.map((lang) => ({ lang, href: `${SITE}${privacyContent[lang].path}` }));

  const canonical = paths.find((p) => p.lang === currentLang).href;
  const tags = paths
    .map(
      (p) =>
        `    <link rel="alternate" hreflang="${pageType === "home" ? homeContent[p.lang].hreflang : privacyContent[p.lang].hreflang}" href="${p.href}">`
    )
    .join("\n");

  return `${tags}
    <link rel="alternate" hreflang="x-default" href="${SITE}${pageType === "home" ? homeContent.en.path : privacyContent.en.path}">
    <link rel="canonical" href="${canonical}">`;
}

function langSwitch(currentLang, pageType) {
  const content = pageType === "home" ? homeContent : privacyContent;
  const paths = LANGS.map((lang) => ({
    lang,
    label: LANG_LABELS[lang],
    href: content[lang].path,
    hreflang: content[lang].hreflang,
  }));

  return paths
    .map((item, i) => {
      const active = item.lang === currentLang ? " active" : "";
      const divider = i < paths.length - 1 ? '<span class="lang-divider">/</span>' : "";
      return `<a href="${item.href}" class="lang-btn${active}" hreflang="${item.hreflang}">${item.label}</a>${divider}`;
    })
    .join("\n            ");
}

function watchButton(c, items) {
  const srcs = items.map((item) => `/assets/video/${item[0]}.mp4`).join("|");
  const posters = items.map((item) => `/assets/video/posters/${item[0]}.jpg`).join("|");
  const tags = items.map((item) => item[1]).join("|");
  return `<button type="button" class="watch" data-videos="${srcs}" data-posters="${posters}" data-tags="${tags}" data-caption="${esc(c.video_caption)}">${esc(c.watch_btn)}</button>`;
}

function storeLink(id) {
  return `<div class="store-badge"><a href="https://apps.apple.com/app/id${id}" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" alt="App Store" width="120" height="40"></a></div>`;
}

function buildHome(lang, c) {
  const privacyPath = privacyContent[lang].path;
  const pfWatch = watchButton(c, [
    ["profitfairy-zh-1", "繁中"],
    ["profitfairy-zh-2", "繁中"],
    ["profitfairy-en-haggle", "EN"],
    ["profitfairy-en-holiday", "EN"],
  ]);
  const rubyWatch = watchButton(c, [
    ["rubydays-zh-1", "繁中"],
    ["rubydays-zh-2", "繁中"],
  ]);
  const aiosWatch = watchButton(c, [["aiossea-en-merge", "EN"]]);
  return `<!DOCTYPE html>
<html lang="${c.htmlLang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>${esc(c.title)}</title>
    <meta name="description" content="${esc(c.description)}">
    <meta name="keywords" content="${esc(c.keywords)}">
${hreflangTags(lang, "home")}
    <meta property="og:type" content="website">
    <meta property="og:url" content="${SITE}${c.path}">
    <meta property="og:title" content="${esc(c.title)}">
    <meta property="og:description" content="${esc(c.description)}">
    <meta property="og:locale" content="${OG_LOCALES[lang]}">
    <meta property="og:image" content="${SITE}/apple-touch-icon.png">
    <meta name="twitter:card" content="summary">
${faviconHead}
${analyticsHead}
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@300;400;500&family=Inter:wght@400;500&family=Unbounded:wght@400;500&family=Noto+Sans+TC:wght@300;400;500&family=Noto+Sans+SC:wght@300;400;500&family=Noto+Sans+JP:wght@300;400;500&family=Noto+Sans+KR:wght@300;400;500&display=swap" rel="stylesheet">
    <style>${homeCss}</style>
    <script type="importmap">{"imports":{"three":"/assets/vendor/three/three.module.min.js"}}</script>
    <script>try{if(matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("reduce");}catch(e){}</script>
</head>
<body>
<canvas id="gl" class="gl-canvas" aria-hidden="true"></canvas>
<div id="intro" class="intro"><p class="intro-name">ANSEL BI</p><div class="intro-line"><span></span></div></div>
<div class="cursor" aria-hidden="true"></div>
<header class="topnav">
    <a class="brand" href="${c.path}">ANSEL BI</a>
    <nav class="top-links">
        <a href="#capabilities">${esc(c.nav_cap)}</a>
        <a href="#works">${esc(c.nav_works)}</a>
        <a href="#contact">${esc(c.nav_commission)}</a>
    </nav>
    <div class="lang-switch">${langSwitch(lang, "home")}</div>
</header>
<main>
    <section class="screen" id="hero">
        <div class="copy">
            <p class="kicker">Ansel Bi</p>
            <h1>${esc(c.hero_title)}</h1>
            <p class="lead">${esc(c.hero_lead)}</p>
            <div class="actions"><a class="cta" href="#contact">${esc(c.cta)}</a></div>
        </div>
    </section>
    <section class="screen" id="manifesto">
        <div class="copy">
            <h2>${esc(c.manifesto_title)}</h2>
            <p class="body">${esc(c.manifesto_body)}</p>
        </div>
    </section>
    <section class="screen" id="capabilities">
        <div class="caps">
            <article class="cap">
                <p class="kicker">${esc(c.cap_kicker)}</p>
                <h3>${esc(c.cap_product_title)}</h3>
                <p>${esc(c.cap_product_body)}</p>
            </article>
            <article class="cap">
                <h3>${esc(c.cap_exp_title)}</h3>
                <p>${esc(c.cap_exp_body)}</p>
            </article>
            <article class="cap">
                <h3>${esc(c.cap_nar_title)}</h3>
                <p>${esc(c.cap_nar_body)}</p>
            </article>
        </div>
    </section>
    <section id="works">
        <article class="screen" id="rubydays" data-product="ruby">
            <div class="copy">
                <p class="kicker">${esc(c.works_kicker)}</p>
                <h2>${esc(c.ruby_name)}</h2>
                <p class="meta"><span>${esc(c.ruby_role)}</span><span>${esc(c.ruby_platform)}</span></p>
                <p class="insight">${esc(c.ruby_insight)}</p>
                <div class="actions">${storeLink("6752606069")}${rubyWatch}</div>
                <p class="fine">${esc(c.ruby_fine)}</p>
                <div class="fallback-visual">
                    <div class="fallback-phone"><img src="${assetSrc("images/screens/ruby-iphone-today.jpg")}" alt="${esc(c.ruby_name)}" width="900" height="1955"></div>
                    <div class="fallback-watch"><img src="${assetSrc("images/screens/ruby-watch-home.jpg")}" alt="Apple Watch" width="422" height="514"></div>
                </div>
            </div>
        </article>
        <article class="screen" id="profitfairy" data-product="pf">
            <div class="copy">
                <h2>ProfitFairy</h2>
                <p class="meta"><span>${esc(c.pf_role)}</span><span>${esc(c.pf_platform)}</span></p>
                <p class="insight">${esc(c.pf_insight)}</p>
                <div class="actions">${storeLink("6740332215")}${pfWatch}</div>
                <div class="fallback-visual"><div class="fallback-phone"><img src="${assetSrc("images/screens/pf-iphone-basic.jpg")}" alt="ProfitFairy" width="900" height="1955" loading="lazy"></div></div>
            </div>
        </article>
        <article class="screen" id="aios" data-product="aios">
            <div class="copy">
                <h2>${esc(c.aios_title)}</h2>
                <p class="meta"><span>${esc(c.aios_role)}</span><span>${esc(c.aios_platform)}</span></p>
                <p class="insight">${esc(c.aios_insight)}</p>
                <p class="note">${esc(c.aios_extra)}</p>
                <p class="fine">${esc(c.aios_detail)}</p>
                <div class="actions">${storeLink("6745821288")}${aiosWatch}</div>
                <div class="fallback-visual"><div class="fallback-phone"><img src="${assetSrc("assets/video/posters/aiossea-en-merge.jpg")}" alt="${esc(c.aios_title)}" width="540" height="960" loading="lazy"></div></div>
            </div>
        </article>
    </section>
    <section class="screen" id="approach">
        <div class="copy">
            <p class="kicker">${esc(c.approach_kicker)}</p>
            <h2>${esc(c.approach_title)}</h2>
            <ol class="steps">
                <li><b>01</b>${esc(c.step1)}</li>
                <li><b>02</b>${esc(c.step2)}</li>
                <li><b>03</b>${esc(c.step3)}</li>
                <li><b>04</b>${esc(c.step4)}</li>
                <li><b>05</b>${esc(c.step5)}</li>
            </ol>
        </div>
    </section>
    <section class="screen" id="about">
        <div class="about">
            <figure class="plaque">
                <img src="${portraitSrc}" alt="Ansel Bi" width="886" height="886">
                <figcaption>Ansel Bi</figcaption>
            </figure>
            <div>
                <p class="kicker">${esc(c.about_kicker)}</p>
                <h2>${esc(c.about_title)}</h2>
                <p class="body">${esc(c.about_body)}</p>
            </div>
        </div>
    </section>
    <section class="screen" id="contact">
        <div class="copy">
            <h2>${esc(c.cta_title)}</h2>
            <p class="lead">${esc(c.cta_body)}</p>
            <div class="actions"><a class="cta" href="mailto:hi@anselbi.com">${esc(c.cta)}</a></div>
            <div class="connect-links">
                <a href="mailto:hi@anselbi.com">hi@anselbi.com</a>
                <a href="https://x.com/Ans1LBi" target="_blank" rel="noopener">@Ans1LBi</a>
            </div>
            <a class="privacy-link" href="${privacyPath}">${esc(c.privacy_link)}</a>
        </div>
    </section>
</main>
<footer><p>© 2026 Ansel Bi</p></footer>
<div id="player" class="player" hidden>
    <button type="button" class="player-backdrop" data-close tabindex="-1" aria-label="${esc(c.video_close)}"></button>
    <div class="player-dialog" role="dialog" aria-modal="true" aria-label="${esc(c.video_play)}">
        <button type="button" class="player-close" data-close aria-label="${esc(c.video_close)}">×</button>
        <video controls playsinline preload="none"></video>
        <p class="player-caption"><span class="player-tag"></span> <span class="cap-text"></span></p>
        <button type="button" class="player-next" data-next hidden>${esc(c.watch_next)}</button>
    </div>
</div>
<script>${homeJs}</script>
</body>
</html>`;
}

function buildPrivacySection(section, contactBtn) {
  let html = `<h2>${esc(section.title)}</h2>`;
  if (section.body) {
    html += `<p>${esc(section.body)}</p>`;
  }
  if (section.paragraphs) {
    html += section.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("");
  }
  if (section.link) {
    html += `<p>${esc(section.link.prefix)}<a href="${section.link.href}" target="_blank" rel="noopener" class="inline-link">${esc(section.link.text)}</a></p>`;
  }
  if (section.title.startsWith("5.")) {
    html += `<p><a href="mailto:hi@anselbi.com" class="contact-btn">${esc(contactBtn)}</a></p>`;
  }
  return html;
}

function buildPrivacy(lang, c) {
  const sections = c.sections.map((s) => buildPrivacySection(s, c.contactBtn)).join("\n            ");
  return `<!DOCTYPE html>
<html lang="${c.htmlLang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>${esc(c.title)}</title>
    <meta name="description" content="${esc(c.description)}">
${hreflangTags(lang, "privacy")}
${faviconHead}
${analyticsHead}
    <link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,300;14..32,400;14..32,500;14..32,600;14..32,700&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=Noto+Serif+TC:wght@400;500;600&family=Noto+Serif+SC:wght@400;500;600&family=Noto+Sans+TC:wght@400;500;600&family=Noto+Sans+SC:wght@400;500;600&family=Noto+Sans+JP:wght@400;500;600&family=Noto+Sans+KR:wght@400;500;600&display=swap" rel="stylesheet">
    <style>${privacyCss}</style>
</head>
<body>
<div class="container">
    <div class="header">
        <div>
            <h1>${esc(c.pageTitle)}</h1>
            <p>${esc(c.updateDate)}</p>
        </div>
        <div class="lang-switch">
            ${langSwitch(lang, "privacy")}
        </div>
    </div>

    <a href="${c.homePath}" class="back-link">${esc(c.backLink)}</a>

    <div id="content">
            ${sections}
    </div>

    <hr>
    <div class="privacy-footer-note">${esc(c.footerNote)}</div>
    <footer>© 2026 Ansel Bi</footer>
</div>
</body>
</html>`;
}

function writeFile(relPath, content) {
  const fullPath = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
  console.log(`  wrote ${relPath}`);
}

function buildSitemap() {
  const urls = [];
  for (const lang of LANGS) {
    urls.push({ loc: `${SITE}${homeContent[lang].path}`, lang: homeContent[lang].hreflang });
    urls.push({ loc: `${SITE}${privacyContent[lang].path}`, lang: privacyContent[lang].hreflang });
  }

  const body = urls
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <xhtml:link rel="alternate" hreflang="${u.lang}" href="${u.loc}"/>
    <changefreq>monthly</changefreq>
    <priority>${u.loc.includes("/privacy/") ? "0.5" : "1.0"}</priority>
  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${body}
</urlset>`;
}

console.log("Building multilingual pages...");
for (const lang of LANGS) {
  writeFile(`${lang}/index.html`, buildHome(lang, homeContent[lang]));
  writeFile(`${lang}/privacy/index.html`, buildPrivacy(lang, privacyContent[lang]));
}

writeFile("sitemap.xml", buildSitemap());
writeFile(
  "robots.txt",
  `User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
`
);

const securityTxt = `Contact: mailto:hi@anselbi.com
Expires: 2027-06-17T00:00:00.000Z
Preferred-Languages: zh-TW, en
Canonical: ${SITE}/.well-known/security.txt
`;
writeFile(".well-known/security.txt", securityTxt);

console.log("Done.");
