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

function nameHeading(c) {
  if (c.chinese_name) {
    return `<h1><span class="chinese-name">${esc(c.chinese_name)}</span> <span class="name-en">${esc(c.name_en)}</span></h1>`;
  }
  return `<h1>${esc(c.name_en)}</h1>`;
}

function rig(kind, file, alt, w, h, opts = {}) {
  const bezelClass =
    kind === "phone"
      ? "bezel-phone"
      : kind === "watch"
        ? "bezel-watch"
        : kind === "pad-land"
          ? "bezel-pad bezel-pad-land"
          : "bezel-pad bezel-pad-port";
  const load = opts.eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  const pos = opts.pos ? ` ${opts.pos}` : "";
  const src = assetSrc(`images/screens/${file}`);
  return `<figure class="rig rig-${kind}${pos}"><div class="bezel ${bezelClass}"><div class="screen"><img src="${src}" alt="${esc(alt)}" width="${w}" height="${h}" ${load} decoding="async"></div></div></figure>`;
}

function aiosSlot(c) {
  return `<figure class="rig rig-phone"><div class="bezel bezel-phone"><div class="screen screen-slot"><img class="slot-icon" src="${aiosIconSrc}" alt="" width="512" height="512" loading="lazy" decoding="async"><p class="slot-label">${esc(c.aios_slot)}</p></div></div></figure>`;
}

function videoCard(c, id, tag) {
  const src = `/assets/video/${id}.mp4`;
  const poster = `/assets/video/posters/${id}.jpg`;
  return `<button type="button" class="video-card" data-video data-src="${src}" data-poster="${poster}" data-caption="${esc(c.video_caption)}" aria-label="${esc(c.video_play)}"><img src="${poster}" alt="" width="540" height="960" loading="lazy" decoding="async"><span class="video-tag">${esc(tag)}</span><span class="video-meta"><span class="video-play" aria-hidden="true"></span><span>${esc(c.video_caption)}</span></span></button>`;
}

function buildHome(lang, c) {
  const privacyPath = privacyContent[lang].path;
  const pfVideos = [
    ["profitfairy-zh-1", "繁中"],
    ["profitfairy-zh-2", "繁中"],
    ["profitfairy-en-haggle", "EN"],
    ["profitfairy-en-holiday", "EN"],
  ]
    .map(([id, tag]) => videoCard(c, id, tag))
    .join("");
  const rubyVideos = [
    ["rubydays-zh-1", "繁中"],
    ["rubydays-zh-2", "繁中"],
  ]
    .map(([id, tag]) => videoCard(c, id, tag))
    .join("");
  const aiosVideos = videoCard(c, "aiossea-en-merge", "EN");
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
    <link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,300;14..32,400;14..32,500;14..32,600;14..32,700&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=Noto+Serif+TC:wght@400;500;600&family=Noto+Serif+SC:wght@400;500;600&family=Noto+Sans+TC:wght@400;500;600&family=Noto+Sans+SC:wght@400;500;600&family=Noto+Sans+JP:wght@400;500;600&family=Noto+Sans+KR:wght@400;500;600&display=swap" rel="stylesheet">
    <style>${homeCss}</style>
    <script type="importmap">{"imports":{"three":"/assets/vendor/three/three.module.min.js"}}</script>
    <script>try{if(matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("reduce");}catch(e){}</script>
</head>
<body>
<canvas id="gl" class="gl-canvas" aria-hidden="true"></canvas>
<div id="boot" class="boot" hidden>
    <p class="boot-mark"></p>
    <div class="boot-line" aria-hidden="true"><span></span></div>
</div>
<nav id="rail" class="rail" aria-label="${esc(c.nav_works)}"></nav>
<nav class="navbar">
    <div class="container nav-bar">
        <a class="nav-brand" href="${c.path}">${esc(c.nav_brand)}</a>
        <div class="nav-menu">
            <a href="#apps" class="nav-link">${esc(c.nav_works)}</a>
            <a href="#stickers" class="nav-link">${esc(c.nav_stickers)}</a>
            <a href="#about" class="nav-link">${esc(c.nav_curator)}</a>
        </div>
        <div class="lang-switch">
            ${langSwitch(lang, "home")}
        </div>
    </div>
</nav>

<main>
    <section class="hero" id="hero" data-scene="hero">
        <div class="hero-stage" data-tilt>
            <div class="hero-tilt">
                <div class="stage-glow" aria-hidden="true"></div>
                <div class="stage-floor" aria-hidden="true"></div>
                ${rig("pad-land", "ruby-ipad-today.jpg", c.ruby_title, 1400, 1050, { eager: true, pos: "rig-hero-pad" })}
                ${rig("phone", "pf-iphone-basic.jpg", "ProfitFairy", 900, 1955, { eager: true, pos: "rig-hero-phone" })}
                ${rig("watch", "ruby-watch-home.jpg", c.ruby_title, 422, 514, { eager: true, pos: "rig-hero-watch" })}
            </div>
        </div>
        <div class="container hero-copy">
            <div class="name-title">${nameHeading(c)}</div>
            <p class="hero-slogan">${esc(c.slogan)}</p>
            <div class="hero-rule" aria-hidden="true"></div>
        </div>
    </section>

    <div id="apps">
        <section class="product" id="profitfairy" data-scene="profitfairy">
            <div class="container product-layout">
                <div class="product-copy">
                    <p class="product-kicker">ProfitFairy</p>
                    <h2>${esc(c.pf_title)}</h2>
                    <p class="product-sub">${esc(c.pf_sub)}</p>
                    <p class="pain">${esc(c.pf_pain)}</p>
                    <p class="feature">${esc(c.pf_feature)}</p>
                    <p class="product-detail">${esc(c.pf_desc)}</p>
                    <div class="store-badge"><a href="https://apps.apple.com/app/id6740332215" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" alt="App Store" width="135" height="44"></a></div>
                </div>
                <div class="product-stage">
                    <div class="shot-row">
                        ${rig("phone", "pf-iphone-basic.jpg", "ProfitFairy", 900, 1955)}
                        ${rig("phone", "pf-iphone-fee.jpg", "", 900, 1955)}
                        ${rig("pad-port", "pf-ipad-basic.jpg", "", 1200, 1600)}
                        ${rig("pad-port", "pf-ipad-fee.jpg", "", 1200, 1600)}
                    </div>
                </div>
            </div>
            <div class="container">
                <div class="video-grid">${pfVideos}</div>
            </div>
        </section>

        <section class="product product-alt" id="rubydays" data-scene="rubydays">
            <div class="container product-layout">
                <div class="product-copy">
                    <p class="product-kicker">RubyDays</p>
                    <h2>${esc(c.ruby_title)}</h2>
                    <p class="product-sub">${esc(c.ruby_sub)}</p>
                    <p class="pain">${esc(c.ruby_pain)}</p>
                    <p class="feature">${esc(c.ruby_feature)}</p>
                    <p class="product-detail">${esc(c.ruby_desc)}</p>
                    <p class="disclaimer">${esc(c.ruby_disclaimer)}</p>
                    <div class="store-badge"><a href="https://apps.apple.com/app/id6752606069" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" alt="App Store" width="135" height="44"></a></div>
                </div>
                <div class="product-stage">
                    <div class="shot-row">
                        ${rig("phone", "ruby-iphone-today.jpg", c.ruby_title, 900, 1955)}
                        ${rig("phone", "ruby-iphone-wellness.jpg", "", 900, 1955)}
                        ${rig("phone", "ruby-iphone-journal.jpg", "", 900, 1955)}
                    </div>
                    <div class="shot-row watch-row">
                        ${rig("watch", "ruby-watch-home.jpg", "", 422, 514)}
                        ${rig("watch", "ruby-watch-care.jpg", "", 422, 514)}
                        ${rig("watch", "ruby-watch-next.jpg", "", 422, 514)}
                    </div>
                </div>
            </div>
            <div class="container">
                <div class="shot-row pad-row">
                    ${rig("pad-land", "ruby-ipad-today.jpg", "", 1400, 1050)}
                    ${rig("pad-land", "ruby-ipad-wellness.jpg", "", 1400, 1050)}
                </div>
                <div class="video-grid cols-2">${rubyVideos}</div>
            </div>
        </section>

        <section class="product" id="aios" data-scene="aios">
            <div class="container product-layout">
                <div class="product-copy">
                    <p class="product-kicker">AIOS Sea</p>
                    <h2>${esc(c.aios_title)}</h2>
                    <p class="product-sub">${esc(c.aios_sub)}</p>
                    <p class="product-kind">${esc(c.aios_kind)}</p>
                    <p class="pain">${esc(c.aios_pain)}</p>
                    <p class="feature">${esc(c.aios_feature)}</p>
                    <p class="product-detail">${esc(c.aios_desc)}</p>
                    <div class="store-badge"><a href="https://apps.apple.com/app/id6745821288" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" alt="App Store" width="135" height="44"></a></div>
                </div>
                <div class="product-stage">
                    <div class="shot-row">
                        ${aiosSlot(c)}
                        <img class="aios-mark" src="${aiosIconSrc}" alt="${esc(c.aios_title)}" width="180" height="180" loading="lazy" decoding="async">
                    </div>
                </div>
            </div>
            <div class="container">
                <div class="video-grid cols-1">${aiosVideos}</div>
            </div>
        </section>
    </div>

    <section class="band" id="stickers" data-scene="stickers">
        <div class="container">
            <p class="section-label">${esc(c.sticker_title)}</p>
            <div class="sticker-grid">
                <div class="sticker-card"><img class="sticker-icon" src="/images/shiba_icon.png" alt="Taiwan Shiba" width="128" height="128" loading="lazy" decoding="async"><div class="sticker-name-zh">${esc(c.taiger_name)}</div><div class="sticker-sub">${esc(c.taiger_sub)}</div><div class="sticker-desc">${esc(c.taiger_desc)}</div><div class="store-badge"><a href="https://apps.apple.com/app/id6761126835" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" alt="App Store" width="120" height="40"></a></div></div>
                <div class="sticker-card"><img class="sticker-icon" src="/images/shiba_daily_icon.png" alt="Taiwan Shiba Daily" width="128" height="128" loading="lazy" decoding="async"><div class="sticker-name-zh">${esc(c.shiba_daily_name)}</div><div class="sticker-sub">${esc(c.shiba_daily_sub)}</div><div class="sticker-desc">${esc(c.shiba_daily_desc)}</div>${stickerStoreBadge(c.shiba_daily_app_id)}</div>
                <div class="sticker-card"><img class="sticker-icon" src="/images/MeowCAT-1_icon.png" alt="MeowCAT-1" width="128" height="128" loading="lazy" decoding="async"><div class="sticker-name-zh">${esc(c.meow1_name)}</div><div class="sticker-sub">${esc(c.meow1_sub)}</div><div class="sticker-desc">${esc(c.meow1_desc)}</div><div class="store-badge"><a href="https://apps.apple.com/app/id6755613138" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" alt="App Store" width="120" height="40"></a></div></div>
                <div class="sticker-card"><img class="sticker-icon" src="/images/MeowCAT-2_icon.png" alt="MeowCAT-2" width="128" height="128" loading="lazy" decoding="async"><div class="sticker-name-zh">${esc(c.meow2_name)}</div><div class="sticker-sub">${esc(c.meow2_sub)}</div><div class="sticker-desc">${esc(c.meow2_desc)}</div><div class="store-badge"><a href="https://apps.apple.com/app/id6755665538" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" alt="App Store" width="120" height="40"></a></div></div>
                <div class="sticker-card"><img class="sticker-icon" src="/images/MeowCAT-3_icon.png" alt="MeowCAT-3" width="128" height="128" loading="lazy" decoding="async"><div class="sticker-name-zh">${esc(c.meow3_name)}</div><div class="sticker-sub">${esc(c.meow3_sub)}</div><div class="sticker-desc">${esc(c.meow3_desc)}</div><div class="store-badge"><a href="https://apps.apple.com/app/id6755676294" target="_blank" rel="noopener"><img src="/images/Download_on_the_App_Store_Badge.png" alt="App Store" width="120" height="40"></a></div></div>
            </div>
        </div>
    </section>

    <section class="about" id="about" data-scene="about">
        <div class="container">
            <header class="about-head">
                <h2>${esc(c.curator_title)}</h2>
                <p class="about-kicker">${esc(c.curator_sub)}</p>
            </header>
            <div class="about-layout">
                <div class="portrait-plate">
                    <img src="${portraitSrc}" alt="Ansel Bi" width="886" height="886" loading="lazy" decoding="async">
                </div>
                <div>
                    <article class="chapter">
                        <p class="chapter-label">${esc(c.past_label)}</p>
                        <h3>${esc(c.past_title)}</h3>
                        <div class="chapter-body">${esc(c.past_body)}</div>
                        <div class="chapter-body">${esc(c.curator_p1)}</div>
                        <div class="measure">
                            <div><div class="stat-number">${esc(c.stat1_num)}</div><div class="stat-item">${esc(c.stat1_txt)}</div></div>
                            <div><div class="stat-number">${esc(c.stat2_num)}</div><div class="stat-item">${esc(c.stat2_txt)}</div></div>
                            <div><div class="stat-number">${esc(c.stat3_num)}</div><div class="stat-item">${esc(c.stat3_txt)}</div></div>
                        </div>
                        <div class="expo">
                            <div class="expo-item"><div class="expo-role">${esc(c.expo_role1)}</div><div class="expo-detail">${esc(c.expo_detail1)}</div></div>
                            <div class="expo-item"><div class="expo-role">${esc(c.expo_role2)}</div><div class="expo-detail">${esc(c.expo_detail2)}</div></div>
                            <div class="expo-item"><div class="expo-role">${esc(c.expo_role3)}</div><div class="expo-detail">${esc(c.expo_fair_note)}${esc(c.expo_fair1)}${esc(c.expo_fair2)}${esc(c.expo_fair3)}${esc(c.expo_fair4)}${esc(c.expo_fair_more)}</div></div>
                            <div class="expo-item"><div class="expo-role">${esc(c.expo_role4)}</div><div class="expo-detail">${esc(c.expo_detail4)}</div></div>
                        </div>
                        <p class="expo-note">${esc(c.expo_note)}</p>
                    </article>
                    <article class="chapter">
                        <p class="chapter-label">${esc(c.transition_label)}</p>
                        <h3>${esc(c.transition_title)}</h3>
                        <div class="chapter-body">${esc(c.transition_body)}</div>
                    </article>
                    <article class="chapter">
                        <p class="chapter-label">${esc(c.present_label)}</p>
                        <h3>${esc(c.present_title)}</h3>
                        <div class="chapter-body">${esc(c.present_body)}</div>
                        <div class="chapter-body">${esc(c.curator_p2)}</div>
                    </article>
                </div>
            </div>
        </div>
    </section>

    <div class="container" id="contact" data-scene="contact">
        <div class="contact-area">
            <a href="mailto:hi@anselbi.com" class="contact-email-link">${esc(c.contact_btn)}</a>
            <div class="contact-note">${esc(c.contact_note)}</div>
        </div>
        <div class="privacy-footer">
            <a href="${privacyPath}" class="privacy-link">${esc(c.privacy_link)}</a>
        </div>
    </div>
</main>

<footer>
    <div class="container">
        <p>© 2026 Ansel Bi</p>
    </div>
</footer>

<div id="player" class="player" hidden>
    <button type="button" class="player-backdrop" data-close tabindex="-1" aria-label="${esc(c.video_close)}"></button>
    <div class="player-dialog" role="dialog" aria-modal="true" aria-label="${esc(c.video_play)}">
        <button type="button" class="player-close" data-close aria-label="${esc(c.video_close)}"><span></span><span></span></button>
        <video controls playsinline preload="none"></video>
        <p class="player-caption"></p>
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
