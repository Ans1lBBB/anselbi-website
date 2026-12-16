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
const siteContent = require("../content/site");
const privacyContent = require("../content/privacy");
const homeCss = fs.readFileSync(path.join(ROOT, "assets/home.css"), "utf8");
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
const portraitPath = path.join(ROOT, "images/ansel_portrait.png");
const portraitSrc = `/images/ansel_portrait.png?v=${crypto
  .createHash("md5")
  .update(fs.readFileSync(portraitPath))
  .digest("hex")
  .slice(0, 8)}`;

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
  return `<div class="store-badge"><a href="https://apps.apple.com/app/id${esc(appId)}" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" style="height:36px;" alt="App Store"></a></div>`;
}

const appFilms = {
  profitfairy: [
    ["ProfitFairy 01", "profitfairy-haggle.mp4"],
    ["ProfitFairy 02", "profitfairy-01.mp4"],
    ["ProfitFairy 03", "profitfairy-02.mp4"],
    ["ProfitFairy 04", "profitfairy-holiday.mp4"],
  ],
  rubydays: [
    ["RubyDays 01", "rubydays-01.mp4"],
    ["RubyDays 02", "rubydays-02.mp4"],
  ],
  aios: [["AIOS Sea 01", "aios-sea-merge.mp4"]],
};

function filmGallery(films, label, playLabel) {
  return `<section class="film-section" aria-label="${esc(label)}"><div class="film-section-heading"><span>${esc(label)}</span><span>${String(films.length).padStart(2, "0")}</span></div><div class="film-gallery">${films
    .map(
      ([, file], index) =>
        `<figure class="film-item"><div class="film-poster"><video controls playsinline preload="none" poster="/images/app-posters/${file.replace(/\.mp4$/i, ".jpg")}" aria-label="${esc(label)} ${String(index + 1).padStart(2, "0")}"><source src="/images/app-films/${file}" type="video/mp4"></video></div><figcaption>${esc(label)} ${String(index + 1).padStart(2, "0")}</figcaption></figure>`
    )
    .join("")}</div></section>`;
}

const screenshotLocales = {
  pf: { "zh-tw": "zh-Hant", "zh-cn": "zh-Hans", en: "en-US", ja: "ja", ko: "ko" },
  ruby: { "zh-tw": "zh-Hant", "zh-cn": "zh-Hans", en: "zh-Hant", ja: "zh-Hant", ko: "zh-Hant" },
};

function screenshotRail(images, label, alt, captions = []) {
  return `<div class="screen-rail" aria-label="${esc(label)}">${images
    .map(
      (src, index) =>
        `<figure class="screen-frame"><img src="${src}" alt="${esc(alt)} ${esc(captions[index] || String(index + 1).padStart(2, "0"))}" loading="lazy" decoding="async"><figcaption>${esc(captions[index] || String(index + 1).padStart(2, "0"))}</figcaption></figure>`
    )
    .join("")}</div>`;
}

function featureList(items) {
  return `<ul class="feature-list">${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
}

function projectCard({ id, index, icon, title, intro, features, storeUrl, screenPaths, screenCaptions = [], watchScreens = [], c, s, inverse = false }) {
  const supportSubject = encodeURIComponent(`${s.app_support_subject}: ${title}`);
  const watchCompanion = id === "rubydays"
    ? `<section class="watch-companion" aria-label="${esc(s.watch_eyebrow)}"><div class="watch-copy"><p class="eyebrow">${esc(s.watch_eyebrow)}</p><h4>${esc(s.watch_title)}</h4><p>${esc(s.watch_intro)}</p><a class="text-link" href="https://apps.apple.com/app/id6752606069" target="_blank" rel="noopener">${esc(s.app_store)} <span aria-hidden="true">↗</span></a></div><div class="watch-rail">${screenshotRail(watchScreens, s.watch_screen_label, s.image_alt, s.watch_screens)}</div></section>`
    : "";
  return `<article class="product-case${inverse ? " product-case-dark" : ""}" id="${id}">
    <div class="case-topline"><span>${String(index).padStart(2, "0")}</span><span>${esc(s.work_eyebrow)}</span><span class="case-topline-rule"></span><img src="${icon}" alt="" loading="lazy"></div>
    <div class="case-copy"><div><p class="eyebrow">${esc(s.screen_label)}</p><h3>${esc(title)}</h3></div><div class="case-summary"><p>${esc(intro)}</p>${featureList(features)}<div class="case-actions"><a class="text-link" href="${storeUrl}" target="_blank" rel="noopener">${esc(s.app_store)} <span aria-hidden="true">↗</span></a><a class="text-link support-link" href="mailto:hi@anselbi.com?subject=${supportSubject}">${esc(s.support_link)} <span aria-hidden="true">↗</span></a></div></div></div>
${screenshotRail(screenPaths, s.screen_label, s.image_alt, screenCaptions)}
${watchCompanion}
${filmGallery(appFilms[id], s.video_label, s.play_video)}
  </article>`;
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

function langSwitch(currentLang, pageType, compact = false) {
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
      const current = compact && active ? ' aria-current="page"' : "";
      const divider = !compact && i < paths.length - 1 ? '<span class="lang-divider">/</span>' : "";
      return `<a href="${item.href}" class="lang-btn${active}" hreflang="${item.hreflang}"${current}>${item.label}</a>${divider}`;
    })
    .join("\n            ");
}

function nameHeading(c) {
  if (c.chinese_name) {
    return `<h1><span class="chinese-name">${esc(c.chinese_name)}</span> <span class="name-en">${esc(c.name_en)}</span></h1>`;
  }
  return `<h1>${esc(c.name_en)}</h1>`;
}

function buildHome(lang, c) {
  const privacyPath = privacyContent[lang].path;
  const s = siteContent[lang];
  const pfLocale = screenshotLocales.pf[lang];
  const rubyLocale = screenshotLocales.ruby[lang];
  const pfScreens = ["01", "02", "03", "04", "05"].map((n) => `/images/app-screens/profitfairy/${pfLocale}/${n}.jpg`);
  const rubyScreens = ["01", "02", "03", "04"].map((n) => `/images/app-screens/rubydays/${rubyLocale}/iphone/${n}.jpg`);
  const aiosScreenNames = ["hub", "album", "divinity", "victory-card", "slide-puzzle", "jigsaw", "memory", "reversi", "goddess-select", "tide"];
  const aiosScreens = aiosScreenNames.map((name) => `/images/app-screens/aios/${name}.jpg`);
  const watchScreens = ["01", "02", "03", "04"].map((n) => `/images/app-screens/rubydays/${rubyLocale}/watch/${n}.jpg`);
  const serviceCards = s.services
    .map(
      (service, index) =>
        `<article class="service-card"><span class="service-index">0${index + 1}</span><h3>${esc(service.title)}</h3><p>${esc(service.body)}</p><div class="service-tags">${service.tags.map((tag) => `<span>${esc(tag)}</span>`).join("")}</div></article>`
    )
    .join("");
  const processSteps = s.process
    .map(
      (step, index) =>
        `<article class="process-step"><span>0${index + 1}</span><h3>${esc(step.title)}</h3><p>${esc(step.body)}</p></article>`
    )
    .join("");
  const stickerItems = [
    ["/images/shiba_icon.png", s.sticker_titles[0], "https://apps.apple.com/app/id6761126835"],
    ["/images/shiba_daily_icon.png", s.sticker_titles[1], `https://apps.apple.com/app/id${esc(c.shiba_daily_app_id)}`],
    ["/images/MeowCAT-1_icon.png", s.sticker_titles[2], "https://apps.apple.com/app/id6755613138"],
    ["/images/MeowCAT-2_icon.png", s.sticker_titles[3], "https://apps.apple.com/app/id6755665538"],
    ["/images/MeowCAT-3_icon.png", s.sticker_titles[4], "https://apps.apple.com/app/id6755676294"],
  ]
    .map(([icon, title, url]) => `<a class="sticker-item" href="${url}" target="_blank" rel="noopener"><img src="${icon}" alt="" loading="lazy"><span>${esc(title)}</span><span class="sticker-arrow" aria-hidden="true">↗</span></a>`)
    .join("");
  const appCases = [
    projectCard({ id: "profitfairy", index: 1, icon: "/images/ProfitFairy_icon.png", title: c.pf_title, intro: s.pf_intro, features: s.pf_features, storeUrl: "https://apps.apple.com/app/id6740332215", screenPaths: pfScreens, c, s }),
    projectCard({ id: "rubydays", index: 2, icon: rubyIconSrc, title: c.ruby_title, intro: s.ruby_intro, features: s.ruby_features, storeUrl: "https://apps.apple.com/app/id6752606069", screenPaths: rubyScreens, watchScreens, c, s, inverse: true }),
    projectCard({ id: "aios", index: 3, icon: aiosIconSrc, title: c.aios_title, intro: s.aios_intro, features: s.aios_features, storeUrl: "https://apps.apple.com/app/id6745821288", screenPaths: aiosScreens, screenCaptions: s.aios_screens, c, s }),
  ].join("");
  return `<!DOCTYPE html>
<html lang="${c.htmlLang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>${esc(c.title)}</title>
    <meta name="description" content="${esc(s.hero_intro)}">
    <meta name="keywords" content="${esc(c.keywords)}">
${hreflangTags(lang, "home")}
    <meta property="og:type" content="website">
    <meta property="og:url" content="${SITE}${c.path}">
    <meta property="og:title" content="${esc(c.title)}">
    <meta property="og:description" content="${esc(s.hero_intro)}">
    <meta property="og:locale" content="${OG_LOCALES[lang]}">
    <meta property="og:image" content="${SITE}/images/ansel_portrait.png">
    <meta name="twitter:card" content="summary">
${faviconHead}
${analyticsHead}
    <link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,300;14..32,400;14..32,500;14..32,600;14..32,700&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=Noto+Serif+TC:wght@400;500;600&family=Noto+Serif+SC:wght@400;500;600&family=Noto+Sans+TC:wght@400;500;600&family=Noto+Sans+SC:wght@400;500;600&family=Noto+Sans+JP:wght@400;500;600&family=Noto+Sans+KR:wght@400;500;600&display=swap" rel="stylesheet">
    <style>${homeCss}</style>
</head>
<body>
<a class="skip-link" href="#main-content">${esc(s.nav_work)}</a>
<nav class="navbar">
    <div class="container nav-bar">
        <a class="nav-monogram" href="${c.path}" aria-label="Ansel Bi">AB<span>.</span></a>
        <div class="nav-menu">
            <a href="#work" class="nav-link">${esc(s.nav_work)}</a>
            <a href="#services" class="nav-link">${esc(s.nav_services)}</a>
            <a href="#about" class="nav-link">${esc(s.nav_about)}</a>
            <a href="#contact" class="nav-link nav-contact">${esc(s.nav_contact)} <span aria-hidden="true">↗</span></a>
        </div>
        <div class="lang-switch" aria-label="Language">
            ${langSwitch(lang, "home", true)}
        </div>
    </div>
</nav>

<main id="main-content">
    <div class="container">
        <section class="hero" aria-labelledby="hero-title">
            <div class="hero-copy">
                <p class="eyebrow"><span class="eyebrow-dot"></span>${esc(s.hero_eyebrow)}</p>
                <h1 id="hero-title">${esc(s.hero_title)}</h1>
                <p class="hero-intro">${esc(s.hero_intro)}</p>
                <div class="hero-actions"><a class="button button-primary" href="#work">${esc(s.hero_primary)} <span aria-hidden="true">↓</span></a><a class="button button-quiet" href="#contact">${esc(s.hero_secondary)} <span aria-hidden="true">↗</span></a></div>
                <div class="hero-proof"><span>${esc(s.proof_one)}</span><span>${esc(s.proof_two)}</span><span>${esc(s.proof_three)}</span></div>
            </div>
            <div class="hero-visual"><div class="portrait-frame"><img src="${portraitSrc}" alt="Ansel Bi" fetchpriority="high"></div><div class="portrait-note"><span>ANSEL BI</span><span>${esc(s.hero_eyebrow)}</span></div><div class="floating-app floating-app-one"><img src="/images/ProfitFairy_icon.png" alt="ProfitFairy"><span>ProfitFairy</span></div><div class="floating-app floating-app-two"><img src="${rubyIconSrc}" alt="RubyDays"><span>RubyDays</span></div><div class="visual-orbit" aria-hidden="true"></div></div>
        </section>

        <section class="work-section section-block" id="work" aria-labelledby="work-title">
            <div class="section-heading"><div><p class="eyebrow">${esc(s.work_eyebrow)}</p><h2 id="work-title">${esc(s.work_title)}</h2></div><p>${esc(s.work_intro)}</p></div>
            ${appCases}
        </section>

        <section class="services-section section-block" id="services" aria-labelledby="services-title"><div class="section-heading"><div><p class="eyebrow">${esc(s.services_eyebrow)}</p><h2 id="services-title">${esc(s.services_title)}</h2></div><p>${esc(s.services_intro)}</p></div><div class="service-grid">${serviceCards}</div></section>

        <section class="process-section section-block" aria-labelledby="process-title"><div class="section-heading"><div><p class="eyebrow">${esc(s.process_eyebrow)}</p><h2 id="process-title">${esc(s.process_title)}</h2></div></div><div class="process-grid">${processSteps}</div></section>

        <section class="about-section section-block" id="about" aria-labelledby="about-title"><div class="about-mark" aria-hidden="true">AB</div><div class="about-copy"><p class="eyebrow">${esc(s.about_eyebrow)}</p><h2 id="about-title">${esc(s.about_title)}</h2><p>${esc(s.about_body)}</p><div class="about-stats"><span>${esc(s.about_stat_one)}</span><span>${esc(s.about_stat_two)}</span><span>${esc(s.about_stat_three)}</span></div></div></section>

        <section class="more-section section-block" aria-labelledby="more-title"><div class="section-heading"><div><p class="eyebrow">${esc(s.more_eyebrow)}</p><h2 id="more-title">${esc(s.more_title)}</h2></div></div><div class="sticker-list">${stickerItems}</div></section>

        <section class="contact-section" id="contact" aria-labelledby="contact-title"><p class="eyebrow">${esc(s.contact_eyebrow)}</p><h2 id="contact-title">${esc(s.contact_title)}</h2><p>${esc(s.contact_intro)}</p><div class="contact-actions"><a class="button button-primary" href="mailto:hi@anselbi.com?subject=${encodeURIComponent(s.project_email_subject)}">${esc(s.contact_email)} <span aria-hidden="true">↗</span></a><a class="social-profile-link" href="https://x.com/Ans1LBi" target="_blank" rel="noopener">${esc(s.contact_x)} <span aria-hidden="true">↗</span></a></div></section>

        <div class="privacy-footer"><a href="mailto:hi@anselbi.com?subject=${encodeURIComponent(s.app_support_subject)}">${esc(s.footer_support)}</a><a href="${privacyPath}" class="privacy-link">${esc(s.footer_privacy)}</a></div>
    </div>
</main>

<footer>
    <div class="container footer-content">
        <a class="footer-brand" href="${c.path}">ANSEL BI<span>.</span></a><p>© 2026 Ansel Bi</p><a href="https://x.com/Ans1LBi" target="_blank" rel="noopener">X <span aria-hidden="true">↗</span></a>
    </div>
</footer>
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
