// Turns a site (plain JSON) into HTML. Used by the live editor in the browser and by the server for published pages.

import { renderScene, SCENE_CSS } from "./scenes.mjs";
import { renderShop, SHOP_CSS, wireShop } from "./shop.mjs";
export { wireShop } from "./shop.mjs";
export { SCENES } from "./scenes.mjs";

export const FONTS_URL = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600;800&family=DM+Serif+Display&family=DM+Sans:wght@400;500;700&family=Space+Grotesk:wght@400;500;700&family=Playfair+Display:wght@400;600;700&family=Lato:wght@400;700&family=Fredoka:wght@400;600;700&family=Nunito:wght@400;600;800&family=Manrope:wght@400;600;800&display=swap";

export const THEMES = {
  warm:    { label: "Warm",    bg: "#fbf5ee", surface: "#ffffff", text: "#2b211c", muted: "#7a6a5f", accent: "#c2410c", onAccent: "#fff", soft: "#f6e3d3", line: "#ead9c9", hfont: "'Fraunces', Georgia, serif", bfont: "'Inter', system-ui, sans-serif", hweight: 600, radius: "20px", transform: "none", spacing: "-0.02em", overlay: "linear-gradient(180deg, rgba(43,25,15,.25), rgba(43,25,15,.72))" },
  fresh:   { label: "Fresh",   bg: "#f3f7f1", surface: "#ffffff", text: "#1c2b21", muted: "#5d7064", accent: "#2f7d4f", onAccent: "#fff", soft: "#dcebdf", line: "#d3e2d6", hfont: "'DM Serif Display', Georgia, serif", bfont: "'DM Sans', system-ui, sans-serif", hweight: 400, radius: "16px", transform: "none", spacing: "-0.01em", overlay: "linear-gradient(180deg, rgba(16,40,26,.2), rgba(16,40,26,.7))" },
  bold:    { label: "Bold",    bg: "#0d0e12", surface: "#17191f", text: "#f4f4f5", muted: "#a1a1aa", accent: "#facc15", onAccent: "#111", soft: "#1f2128", line: "#2a2d36", hfont: "'Space Grotesk', system-ui, sans-serif", bfont: "'Space Grotesk', system-ui, sans-serif", hweight: 700, radius: "6px", transform: "uppercase", spacing: "-0.03em", overlay: "linear-gradient(180deg, rgba(0,0,0,.35), rgba(0,0,0,.85))" },
  elegant: { label: "Elegant", bg: "#faf8f4", surface: "#ffffff", text: "#141414", muted: "#6b6559", accent: "#8b6e35", onAccent: "#fff", soft: "#f1ebdf", line: "#e5dccb", hfont: "'Playfair Display', Georgia, serif", bfont: "'Lato', system-ui, sans-serif", hweight: 400, radius: "0px", transform: "none", spacing: "0", overlay: "linear-gradient(180deg, rgba(10,10,10,.3), rgba(10,10,10,.75))" },
  playful: { label: "Playful", bg: "#fff6fa", surface: "#ffffff", text: "#3a2340", muted: "#86698b", accent: "#c53b83", onAccent: "#fff", soft: "#fde0ef", line: "#f6cfe2", hfont: "'Fredoka', system-ui, sans-serif", bfont: "'Nunito', system-ui, sans-serif", hweight: 600, radius: "28px", transform: "none", spacing: "-0.01em", overlay: "linear-gradient(180deg, rgba(90,20,70,.2), rgba(90,20,70,.7))" },
  minimal: { label: "Minimal", bg: "#ffffff", surface: "#f7f7f8", text: "#111827", muted: "#6b7280", accent: "#111827", onAccent: "#fff", soft: "#f3f4f6", line: "#e5e7eb", hfont: "'Inter', system-ui, sans-serif", bfont: "'Inter', system-ui, sans-serif", hweight: 800, radius: "12px", transform: "none", spacing: "-0.04em", overlay: "linear-gradient(180deg, rgba(0,0,0,.2), rgba(0,0,0,.7))" },
  ocean:   { label: "Ocean",   bg: "#f2f7fb", surface: "#ffffff", text: "#0f2437", muted: "#557086", accent: "#0e7490", onAccent: "#fff", soft: "#dbeef5", line: "#d3e3ec", hfont: "'Manrope', system-ui, sans-serif", bfont: "'Manrope', system-ui, sans-serif", hweight: 800, radius: "18px", transform: "none", spacing: "-0.03em", overlay: "linear-gradient(180deg, rgba(8,30,48,.25), rgba(8,30,48,.75))" },
};

const photo = (id, w = 1600) => !id ? "" : /^(https?:|\/)/.test(id) ? id : `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const paras = (s) => esc(s).split(/\n{2,}|\n/).map((p) => `<p>${p}</p>`).join("");
const DAYS = [["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"], ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"]];
const NAV = { shop: "Shop", form: "Contact", video: "Video", about: "About", menu: null, gallery: "Gallery", testimonials: "Reviews", hours: "Hours", map: "Find us", contact: "Contact" };

const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// Custom colours (from "make it navy") override the theme; supporting tints are mixed from them.
function colorVars(c) {
  if (!c) return "";
  let v = "";
  if (c.accent) v += `--accent:${c.accent};--on-accent:${lum(c.accent) > 0.45 ? "#111" : "#fff"};`;
  if (c.background) v += `--bg:${c.background};--surface:color-mix(in srgb,var(--text) 5%,${c.background});`;
  if (c.text) v += `--text:${c.text};--muted:color-mix(in srgb,${c.text} 62%,var(--bg));`;
  if (c.accent || c.background) v += `--soft:color-mix(in srgb,var(--accent) 16%,var(--bg));`;
  if (c.background || c.text) v += `--line:color-mix(in srgb,var(--text) 14%,var(--bg));`;
  return v;
}

export function themeVars(name, colors) {
  const t = THEMES[name] || THEMES.minimal;
  return colorVars(colors) ? themeBase(t) + colorVars(colors) : themeBase(t);
}
function themeBase(t) {
  return `--bg:${t.bg};--surface:${t.surface};--text:${t.text};--muted:${t.muted};--accent:${t.accent};--on-accent:${t.onAccent};--soft:${t.soft};--line:${t.line};--hfont:${t.hfont};--bfont:${t.bfont};--hweight:${t.hweight};--radius:${t.radius};--htransform:${t.transform};--hspacing:${t.spacing};--overlay:${t.overlay};`;
}

function section(s, site) {
  const b = site.business;
  const LABELS = { shop: "Shop", video: "Video", form: "Contact form", scene: "Animated scene", hero: "Header", announcement: "Banner", about: "About", menu: "Menu", gallery: "Gallery", testimonials: "Reviews", hours: "Opening hours", map: "Map", call: "Click-to-call", contact: "Contact" };
  const k = Number(s.scale) && Number(s.scale) !== 1 ? Number(s.scale) : 0;
  const lay = `${s.align ? ` align-${s.align}` : ""}${s.valign ? ` valign-${s.valign}` : ""}${s.flip ? " flip" : ""}`;
  const attrs = `class="s s-${s.type}${k ? " scaled" : ""}${lay}" data-section="${esc(s.id)}" data-label="${LABELS[s.type] || s.type}" id="${esc(s.type)}"${k ? ` style="--k:${k}"` : ""}`;
  switch (s.type) {
    case "hero": return `<section ${attrs}>
      ${s.video ? `<video class="hero-bg hero-video" autoplay muted loop playsinline ${s.poster ? `poster="${esc(s.poster)}"` : ""} src="${esc(s.video)}"></video>` : `<div class="hero-bg" style="background-image:url('${photo(s.image)}')"></div>`}<div class="hero-overlay"></div>${s.scene ? renderScene(s.scene, "header") : ""}
      <div class="wrap hero-inner">
        <p class="eyebrow">${esc([b.type, b.city].filter(Boolean).join(" · "))}</p>
        <h1>${esc(s.heading)}</h1>
        ${s.subheading ? `<p class="lead">${esc(s.subheading)}</p>` : ""}
        ${s.button && buttonHref(site, s) ? `<a class="btn" ${linkAttrs(buttonHref(site, s))}>${esc(s.button)}</a>` : ""}
      </div></section>`;
    case "announcement": return `<section ${attrs}><div class="wrap"><p><span class="spark" aria-hidden="true">✦</span>${esc(s.text)}<span class="spark" aria-hidden="true">✦</span></p></div></section>`;
    case "about": return `<section ${attrs}><div class="wrap about-grid">
      <div class="about-text"><p class="eyebrow">About</p><h2>${esc(s.heading)}</h2><div class="body">${paras(s.body)}</div></div>
      ${s.image ? `<div class="about-img"><img src="${photo(s.image, 1000)}" alt="${esc(site.altText?.[s.image] || "")}"></div>` : ""}
      </div></section>`;
    case "menu": return `<section ${attrs}><div class="wrap">
      <div class="head"><h2>${esc(s.heading)}</h2>${s.subheading ? `<p class="sub">${esc(s.subheading)}</p>` : ""}</div>
      <div class="items">${(s.items || []).map((i, k) => `<div class="item" style="--i:${k}"><div class="item-top"><span class="name">${esc(i.name)}</span><span class="dots"></span><span class="price">${esc(i.price)}</span></div>${i.description ? `<p class="desc">${esc(i.description)}</p>` : ""}</div>`).join("")}</div>
      </div></section>`;
    case "gallery": return `<section ${attrs}><div class="wrap">
      <div class="head"><h2>${esc(s.heading)}</h2></div>
      <div class="gal n${Math.min((s.images || []).length, 6)}">${(s.images || []).slice(0, 6).map((id, k) => `<div class="g g${k}" style="--i:${k}"><img src="${photo(id, 900)}" alt="${esc(site.altText?.[id] || "")}" loading="lazy"></div>`).join("")}</div>
      </div></section>`;
    case "testimonials": return `<section ${attrs}><div class="wrap">
      <div class="head"><h2>${esc(s.heading)}</h2></div>
      <div class="quotes">${(s.items || []).map((q, k) => `<figure class="quote" style="--i:${k}"><div class="stars">★★★★★</div><blockquote>“${esc(q.quote)}”</blockquote><figcaption>— ${esc(q.author)}</figcaption></figure>`).join("")}</div>
      </div></section>`;
    case "hours": {
      const today = DAYS[(new Date().getDay() + 6) % 7][0];
      return `<section ${attrs}><div class="wrap narrow-wrap">
      <div class="head"><h2>${esc(s.heading)}</h2></div>
        <table class="hours">${DAYS.map(([k, d], n) => `<tr style="--i:${n}" class="${k === today ? "today" : ""}"><td>${d}${k === today ? ' <span class="today-tag">Today</span>' : ""}</td><td>${esc(b.hours?.[k] || "—")}</td></tr>`).join("")}</table>
      </div></section>`;
    }
    case "map": {
      const where = b.address || b.city || b.name;
      return `<section ${attrs}><div class="wrap map-grid">
      <div class="addr"><p class="eyebrow">Find us</p><h2>${esc(s.heading)}</h2><p class="big">${esc(where)}</p>
        <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(where)}">Get directions →</a></div>
      <iframe class="map" src="https://maps.google.com/maps?q=${encodeURIComponent(where)}&z=15&output=embed"></iframe>
      </div></section>`;
    }
    case "shop": return renderShop(s, attrs);
    case "pagetitle": return `<section ${attrs}><div class="wrap"><a class="page-back" href="?page=" data-page="">← ${esc(site.business.name)}</a><h1>${esc(s.heading)}</h1></div></section>`;
    case "video": return `<section ${attrs}><div class="wrap">
      ${s.heading ? `<div class="head"><h2>${esc(s.heading)}</h2></div>` : ""}
      <div class="video-frame">${s.video ? `<video controls playsinline preload="metadata" ${s.poster ? `poster="${esc(s.poster)}"` : ""} src="${esc(s.video)}"></video>` : ""}</div>
      </div></section>`;
    case "form": return `<section ${attrs}><div class="wrap form-wrap">
      <div class="form-intro"><p class="eyebrow">Contact</p><h2>${esc(s.heading)}</h2>${s.body ? `<p class="sub">${esc(s.body)}</p>` : ""}</div>
      <form class="site-form" data-site="${esc(b.name)}" novalidate>
        <label><span>Name</span><input name="name" autocomplete="name" required maxlength="80" placeholder="Your name"></label>
        <label><span>Email</span><input name="email" type="email" autocomplete="email" required maxlength="120" placeholder="you@example.com"></label>
        <label class="full"><span>Message</span><textarea name="message" rows="5" required maxlength="2000" placeholder="How can we help?"></textarea></label>
        <button class="btn" type="submit">${esc(s.button || "Send message")}</button><p class="form-status" role="status"></p>
      </form></div></section>`;
    case "scene": return `<section ${attrs}>${s.heading ? `<p class="scene-caption">${esc(s.heading)}</p>` : ""}${renderScene(s.scene, "strip")}</section>`;
    case "call": return `<section ${attrs}><div class="wrap call-band">
      <div><p class="eyebrow">${esc(s.subheading || "Talk to a real person")}</p><h2>${esc(s.heading)}</h2></div>
      <a class="call-btn" href="tel:${esc((b.phone || "").replace(/[^+\d]/g, ""))}"><span class="ring">📞</span><span><small>Tap to call</small>${esc(b.phone)}</span></a>
      </div></section>`;
    case "contact": return `<section ${attrs}><div class="wrap"><div class="contact-card">
      <h2>${esc(s.heading)}</h2>${s.body ? `<p class="sub">${esc(s.body)}</p>` : ""}
      <div class="contact-row">${b.phone ? `<a class="chip" href="tel:${esc(b.phone)}">☎&nbsp; ${esc(b.phone)}</a>` : ""}${b.email ? `<a class="chip" href="mailto:${esc(b.email)}">✉&nbsp; ${esc(b.email)}</a>` : ""}</div>
      ${s.button && b.email ? `<a class="btn" href="mailto:${esc(b.email)}">${esc(s.button)}</a>` : ""}
      </div></div></section>`;
    default: return "";
  }
}

// The header's main button points at the most useful section that exists; hidden if there's none yet.
function ctaHref(site) {
  if (site._cta !== undefined) return site._cta;
  const t = ["shop", "menu", "form", "call", "contact", "map", "hours"].find((x) => site.sections.some((s) => s.type === x));
  return t ? `#${t}` : "";
}

// ---- Pages: a section with s.page lives on its own page (?page=<slug>); everything else is the home page ----
export const pageLabel = (slug) => String(slug || "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
export function sitePages(site) {
  const named = (site.pages || []).map((p) => ({ slug: p.slug, label: p.label || pageLabel(p.slug) }));
  for (const s of site.sections) if (s.page && !named.some((p) => p.slug === s.page)) named.push({ slug: s.page, label: pageLabel(s.page) });
  return orderByMenu(site, named);
}

// ---- Menu order set by voice ("put Let's Talk at the far right"): site.navOrder is a list of menu labels ----
export const menuKey = (label) => String(label || "").toLowerCase().replace(/[^a-z0-9]/g, "");
export function orderByMenu(site, items) {
  const order = (site.navOrder || []).map(menuKey);
  if (!order.length) return items;
  const rank = (it, i) => { const k = order.indexOf(menuKey(it.label)); return k < 0 ? order.length + i : k; };
  return items.map((it, i) => ({ it, r: rank(it, i) })).sort((a, b) => a.r - b.r).map((x) => x.it);
}
// Every entry the menu can show, in order (Home first): [{ label, href, page? }]
export function menuItems(site) {
  const seen = new Set();
  const anchors = site.sections.filter((s) => s.type in NAV && !s.page)
    .map((s) => ({ label: NAV[s.type] || (s.heading && s.heading.length <= 14 ? s.heading : "Menu"), href: `#${s.type}` }))
    .filter((l) => !seen.has(l.label) && seen.add(l.label)).slice(0, 6);
  const pages = (site._pages || sitePages(site)).map((p) => ({ label: p.label, href: `?page=${p.slug}`, page: p.slug }));
  return orderByMenu(site, [{ label: "Home", href: "?page=", page: "" }, ...anchors, ...pages]);
}
// Where a button goes: "page:<slug>", "#<section type>", or a web address. Returns { href, page } for the current view.
function linkTarget(site, link) {
  if (!link) return null;
  if (link.startsWith("page:")) { const slug = link.slice(5); return { href: `?page=${slug}`, page: slug }; }
  if (/^https?:\/\//.test(link)) return { href: link };
  if (link.startsWith("#")) {
    const sec = (site._all || site.sections).find((x) => x.type === link.slice(1));
    if (sec?.page && sec.page !== site._page) return { href: `?page=${sec.page}`, page: sec.page };
    if (!sec?.page && site._page) return { href: `?page=${link}`, page: "" };
    return { href: link };
  }
  return null;
}
function buttonHref(site, hero) {
  const t = hero && linkTarget(site, hero.buttonLink);
  if (t) return t;
  const h = ctaHref(site);
  return h ? { href: h, page: h.startsWith("?page=") ? h.slice(6) : undefined } : null;
}
const linkAttrs = (t) => `href="${esc(t.href)}"${t.page !== undefined ? ` data-page="${esc(t.page)}"` : ""}${/^https?:/.test(t.href) ? ` target="_blank" rel="noopener"` : ""}`;
export function pageView(site, page) {
  const pages = sitePages(site);
  if (!pages.length) return site;
  const cur = pages.some((p) => p.slug === page) ? page : null;
  const t = ["shop", "menu", "form", "call", "contact", "map", "hours"].map((x) => site.sections.find((s) => s.type === x)).find(Boolean);
  const v = { ...site, _all: site.sections, _pages: pages, _page: cur, _cta: t ? (t.page ? `?page=${t.page}` : cur ? "?page=" : `#${t.type}`) : "" };
  v.sections = cur
    ? [{ id: `page-${cur}`, type: "pagetitle", heading: pages.find((p) => p.slug === cur).label }, ...site.sections.filter((s) => s.page === cur)]
    : site.sections.filter((s) => !s.page);
  return v;
}

// Text styles set by voice: { heading: {color, font}, body: {color, font} } on a section or the whole site.
const SYSTEM_FONTS = { "times new roman": "'Times New Roman', Times, serif", times: "'Times New Roman', Times, serif", georgia: "Georgia, serif", arial: "Arial, Helvetica, sans-serif", helvetica: "Helvetica, Arial, sans-serif", "courier new": "'Courier New', Courier, monospace", courier: "'Courier New', Courier, monospace", verdana: "Verdana, sans-serif", "trebuchet ms": "'Trebuchet MS', sans-serif", palatino: "Palatino, 'Palatino Linotype', serif", garamond: "Garamond, 'EB Garamond', serif", "comic sans": "'Comic Sans MS', 'Comic Sans', cursive", "comic sans ms": "'Comic Sans MS', 'Comic Sans', cursive" };
const cleanFont = (f) => String(f || "").replace(/[^A-Za-z0-9 ]/g, "").trim().slice(0, 40);
const fontStack = (f) => { const n = cleanFont(f); return SYSTEM_FONTS[n.toLowerCase()] || `'${n}', ${/mono|code|courier/i.test(n) ? "monospace" : /sans|grotesk|inter|roboto|lato|nunito|poppins|montserrat|open/i.test(n) ? "sans-serif" : "serif"}`; };
const googleFont = (f) => { const n = cleanFont(f); return n && !SYSTEM_FONTS[n.toLowerCase()] ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(n).replace(/%20/g, "+")}:wght@400;600;700&display=swap">` : ""; };
function textStyleCss(scope, ts) {
  if (!ts) return "";
  let css = "", links = "";
  const H = `${scope} h1,${scope} h2,${scope} h3,${scope} .logo,${scope} .p-top h3`;
  const B = `${scope} p,${scope} li,${scope} td,${scope} blockquote,${scope} figcaption,${scope} .desc,${scope} .p-desc,${scope} label`;
  for (const [sel, st] of [[H, ts.heading], [B, ts.body]]) {
    if (!st) continue;
    const rules = `${st.color ? `color:${st.color} !important;` : ""}${st.font ? `font-family:${fontStack(st.font)} !important;` : ""}`;
    if (rules) css += `${sel}{${rules}}`;
    if (st.font) links += googleFont(st.font);
  }
  return css ? `${links}<style>${css}</style>` : "";
}

// A banner with an end date hides itself once that date has passed ("2-for-1 until Sunday").
// A plain date (2026-11-30) lasts through the end of that day, local time.
export function bannerExpired(s, now = new Date()) {
  if (s.type !== "announcement" || !s.until) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s.until)) return now.toLocaleDateString("en-CA") > s.until;
  return now.getTime() > Date.parse(s.until);
}

// ---- Other languages ("add a Punjabi version") ----
// The owner's text has keys (sectionId.field, sectionId.items.2.name, product.<id>.name, business.tagline).
// Fixed labels on the page ("Monday", "Get directions →", form placeholders) use the key "ui:<English text>".
// VoiceOS's AI writes the translations; they are stored in site.translations[code].texts.
const RTL = ["ar", "he", "fa", "ur", "ps", "yi", "ckb", "sd", "ug", "dv"];
export const isRtl = (code) => RTL.includes(String(code || "").toLowerCase().split("-")[0]);
const TEXT_FIELDS = ["heading", "subheading", "body", "button", "text"];

export function contentTexts(site) {
  const out = [];
  const add = (key, v) => { if (typeof v === "string" && /\p{L}/u.test(v) && v.trim() !== site.business.name) out.push({ key, text: v }); };
  add("business.type", site.business.type);
  add("business.tagline", site.business.tagline);
  for (const s of site.sections) {
    for (const f of TEXT_FIELDS) add(`${s.id}.${f}`, s[f]);
    (s.items || []).forEach((it, i) => { add(`${s.id}.items.${i}.name`, it.name); add(`${s.id}.items.${i}.description`, it.description); add(`${s.id}.items.${i}.quote`, it.quote); });
    for (const p of s.products || []) { add(`product.${p.id}.name`, p.name); add(`product.${p.id}.description`, p.description); }
  }
  return out;
}

export function translateSite(site, texts) {
  const t = structuredClone(site);
  const get = (key, v) => (texts[key] !== undefined && texts[key] !== "" ? texts[key] : v);
  t.business.type = get("business.type", t.business.type);
  t.business.tagline = get("business.tagline", t.business.tagline);
  for (const s of t.sections) {
    for (const f of TEXT_FIELDS) if (typeof s[f] === "string") s[f] = get(`${s.id}.${f}`, s[f]);
    (s.items || []).forEach((it, i) => { for (const f of ["name", "description", "quote"]) if (it[f]) it[f] = get(`${s.id}.items.${i}.${f}`, it[f]); });
    for (const p of s.products || []) { p.name = get(`product.${p.id}.name`, p.name); p.description = get(`product.${p.id}.description`, p.description); }
  }
  return t;
}

const unesc = (s) => String(s).replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " }[e]));
// Fixed labels the page shows in English: every text node and placeholder that isn't the owner's own content.
export function uiTexts(site) {
  const plain = { ...site, translations: null };
  const html = renderBody(plain).replace(/<(style|script|svg)[\s\S]*?<\/\1>/g, "");
  const b = site.business;
  const own = new Set(contentTexts(site).map((x) => x.text.trim()));
  const keep = [b.name, b.city, b.address, b.phone, b.email, ...site.sections.flatMap((s) => (s.items || []).map((i) => i.author))].filter((x) => x && String(x).length > 2);
  const found = new Set();
  for (const m of html.matchAll(/>([^<>]+)<|placeholder="([^"]+)"/g)) {
    const t = unesc(m[1] ?? m[2]).replace(/\s+/g, " ").trim();
    if (!/\p{L}{2}/u.test(t) || own.has(t) || own.has(t.replace(/^[“"']|[”"']$/g, "")) || /@/.test(t) || keep.some((k) => t.includes(k))) continue;
    if (/\d/.test(t) && !/\p{L}{3}/u.test(t.replace(/\b(am|pm)\b/gi, ""))) continue; // prices, times, phone numbers
    found.add(t);
  }
  return [...found];
}

// Everything a language still needs: [{ key, text }] in English. With code, only what isn't translated yet.
export function textsToTranslate(site, code) {
  const have = (code && site.translations?.[code]?.texts) || {};
  return [...contentTexts(site), ...uiTexts(site).map((t) => ({ key: `ui:${t}`, text: t }))].filter((x) => !have[x.key]);
}

function translateUi(html, texts) {
  const swap = (t) => { const k = `ui:${unesc(t).replace(/\s+/g, " ").trim()}`; return texts[k] ? esc(texts[k]) : null; };
  return html
    .replace(/(<(?:style|script|svg)[\s\S]*?<\/(?:style|script|svg)>)|>([^<>]+)</g, (m, skip, t) => { if (skip) return m; const r = swap(t); return r ? `>${t.match(/^\s*/)[0]}${r}${t.match(/\s*$/)[0]}<` : m; })
    .replace(/placeholder="([^"]+)"/g, (m, t) => { const r = swap(t); return r ? `placeholder="${r}"` : m; });
}

function languageSwitch(site, lang) {
  const tr = site.translations || {};
  const codes = Object.keys(tr);
  if (!codes.length) return "";
  const cur = lang && tr[lang] ? lang : "en";
  const link = (code, label) => `<a href="?lang=${esc(code)}" lang="${esc(code)}" hreflang="${esc(code)}"${code === cur ? ` aria-current="true"` : ""}>${esc(label)}</a>`;
  return `<div class="langs" role="navigation" aria-label="Language">${link("en", "English")}${codes.map((c) => link(c, tr[c].label || tr[c].name || c)).join("")}</div>`;
}

export function renderBody(site, lang, page) {
  site = pageView(site, page);
  const tr = lang && lang !== "en" ? site.translations?.[lang] : null;
  if (tr) {
    const texts = { ...(tr.texts || {}) };
    // Labels copied from the owner's text (a heading reused in the menu bar) get the same translation.
    for (const x of contentTexts(site)) if (texts[x.key] && !texts[`ui:${x.text.trim()}`]) texts[`ui:${x.text.trim()}`] = texts[x.key];
    const html = renderBodyIn(translateSite(site, texts), lang);
    return translateUi(html, texts);
  }
  return renderBodyIn(site, null);
}

function renderBodyIn(site, lang) {
  const b = site.business;
  const seenNav = new Set();
  // Home appears only when there are other pages; on another page, section links point back to the home page.
  const navLinks = menuItems({ ...site, sections: site._all || site.sections })
    .filter((m) => (m.page === "" ? !!site._page : m.page === undefined ? true : m.page !== site._page))
    .filter((m) => m.page !== "" || site._pages)
    .map((m) => m.page !== undefined
      ? `<a href="${esc(m.href)}" data-page="${esc(m.page)}">${esc(m.label)}</a>`
      : `<a href="${site._page ? `?page=${esc(m.href)}` : esc(m.href)}"${site._page ? ` data-page=""` : ""}>${esc(m.label)}</a>`).join("");
  const cta = site.sections.find((s) => s.type === "hero")?.button;
  const acc = site.accessibility || {};
  return `<div class="site theme-${esc(site.theme)} anim-${esc(site.animation || "none")}${acc.text && acc.text !== "normal" ? ` text-${esc(acc.text)}` : ""}" style="${themeVars(site.theme, site.colors)}${Number(site.scale) && site.scale !== 1 ? `zoom:${Number(site.scale)};` : ""}"${lang ? ` lang="${esc(lang)}" dir="${isRtl(lang) ? "rtl" : "ltr"}"` : ""}>
  <a class="skip" href="#main">Skip to content</a>
  <header class="nav"><div class="wrap nav-inner"><a class="logo" href="#">${esc(b.name)}</a><nav aria-label="Sections">${navLinks}</nav>${languageSwitch(site, lang)}${cta && buttonHref(site, (site._all || site.sections).find((x) => x.type === "hero")) ? `<a class="btn small" ${linkAttrs(buttonHref(site, (site._all || site.sections).find((x) => x.type === "hero")))}>${esc(cta)}</a>` : ""}</div></header>
  ${textStyleCss(".site", site.textStyle)}
  <main id="main" tabindex="-1">${site.sections.filter((s) => !bannerExpired(s)).map((s) => textStyleCss(`.site [data-section="${esc(s.id)}"]`, s.textStyle) + section(s, site)).join("\n")}</main>
  ${site.sections.some((s) => s.type === "call") && b.phone ? `<a class="float-call" href="tel:${esc(b.phone.replace(/[^+\d]/g, ""))}">📞 Call now</a>` : ""}
  ${acc.toolbar ? `<div class="a11y"><div class="a11y-panel" id="a11y-panel" hidden><p>Make this page easier to read</p><button type="button" data-a11y="large" aria-pressed="false">Bigger text</button><button type="button" data-a11y="contrast" aria-pressed="false">High contrast</button><button type="button" data-a11y="still" aria-pressed="false">Less motion</button></div><button type="button" class="a11y-btn" aria-expanded="false" aria-controls="a11y-panel" aria-label="Accessibility options"><span aria-hidden="true">Aa</span></button></div>` : ""}
  <footer class="foot"><div class="wrap foot-inner"><span class="logo">${esc(b.name)}</span>${b.address ? `<span>${esc(b.address)}</span>` : ""}<span>© ${new Date().getFullYear()} · Built by voice</span></div></footer>
</div>`;
}

export const SITE_CSS = `
.site{background:var(--bg);color:var(--text);font-family:var(--bfont);line-height:1.6;transition:background .5s,color .5s;min-height:100%}
.site *{box-sizing:border-box}
.site h1,.site h2,.site .logo{font-family:var(--hfont);font-weight:var(--hweight);text-transform:var(--htransform);letter-spacing:var(--hspacing);line-height:1.08;margin:0}
.site h2{font-size:clamp(28px,3.6vw,44px);margin-bottom:12px}
.site p{margin:0 0 12px}
.site a{color:inherit;text-decoration:none}
.site img{display:block;width:100%;height:100%;object-fit:cover}
.site .wrap{max-width:1120px;margin:0 auto;padding:0 28px}
.site .s{padding:88px 0;position:relative;transition:background .5s}
.site .eyebrow{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);font-weight:600;margin-bottom:14px}
.site .head{text-align:center;max-width:680px;margin:0 auto 44px}
.site .sub{color:var(--muted);font-size:18px}
.site .btn{display:inline-block;background:var(--accent);color:var(--on-accent);padding:14px 28px;border-radius:var(--radius);font-weight:600;transition:transform .2s,box-shadow .2s}
.site .btn:hover{transform:translateY(-2px);box-shadow:0 10px 24px -10px var(--accent)}
.site .btn.small{padding:9px 18px;font-size:14px}
.site .nav{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.site .nav-inner{display:flex;align-items:center;gap:28px;min-height:68px}
.site .nav .logo,.site .nav nav a,.site .nav .btn{white-space:nowrap}
.site .nav .logo{font-size:22px;margin-right:auto}
.site .nav nav{display:flex;gap:22px;font-size:15px;color:var(--muted)}
.site .nav nav a:hover{color:var(--text)}
/* alignment and placement set by voice ("right-align the title", "photo on the left") */
.site .s.align-left .head,.site .s.align-left .wrap{text-align:left}.site .s.align-left .head{margin-left:0}
.site .s.align-center .wrap,.site .s.align-center .head{text-align:center}
.site .s.align-right .wrap,.site .s.align-right .head{text-align:right}.site .s.align-right .head{margin-right:0}
.site .s-hero.align-center .hero-inner{display:flex;flex-direction:column;align-items:center;text-align:center}
.site .s-hero.align-right .hero-inner{display:flex;flex-direction:column;align-items:flex-end;text-align:right}
.site .s-hero.align-center .lead,.site .s-hero.align-right .lead{max-width:620px}
.site .s-hero.valign-top{align-items:flex-start}.site .s-hero.valign-top .hero-inner{padding-top:72px}
.site .s-hero.valign-middle{align-items:center}.site .s-hero.valign-middle .hero-inner{padding-top:72px;padding-bottom:72px}
.site .s.flip .about-grid>.about-img,.site .s.flip .map-grid>.map,.site .s.flip .form-wrap>form{order:-1}
/* sizes set by voice ("make the reviews smaller", "zoom in on the header") */
.site .s.scaled>.wrap,.site .s-hero.scaled .hero-inner{zoom:var(--k)}
.site .s.scaled:not(.s-hero):not(.s-announcement){padding-top:calc(88px * var(--k));padding-bottom:calc(88px * var(--k))}
.site .s-hero.scaled{min-height:calc(clamp(460px,72vh,760px) * var(--k))}
.site .nav nav a,.site .nav .logo,.site .nav .btn{white-space:nowrap}
/* With a language switch, the small header button gives way so the bar stays on one line (the header photo has the same button) */
@media (max-width:1320px){.site .nav-inner:has(.langs) .btn.small{display:none}}
.site.narrow .nav-inner:has(.langs) .btn.small{display:none}
.site .langs{flex:none;display:flex;gap:2px;font-size:14px;background:var(--soft);border-radius:999px;padding:3px}
.site .langs a{padding:6px 11px;border-radius:999px;color:var(--muted);text-decoration:none;white-space:nowrap}
.site .langs a[aria-current]{background:var(--surface);color:var(--text);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.site .s-hero{min-height:clamp(460px,72vh,760px);display:flex;align-items:flex-end;padding:0;color:#fff;overflow:hidden}
.site .hero-bg{position:absolute;inset:0;background-size:cover;background-position:center;transform:scale(1.03);transition:background-image .6s}
.site .hero-overlay{position:absolute;inset:0;background:var(--overlay)}
.site .hero-inner{position:relative;z-index:2;padding-top:120px;padding-bottom:96px;width:100%}
.site .s-hero .eyebrow{color:#fff;opacity:.85}
.site .s-hero h1{font-size:clamp(44px,7vw,92px);max-width:900px;color:#fff}
.site .s-hero .lead{font-size:clamp(18px,2vw,22px);max-width:620px;opacity:.92;margin:20px 0 32px}
.site .s-announcement{background:var(--accent);color:var(--on-accent);padding:14px 0;text-align:center;font-weight:600;letter-spacing:.02em}
.site .s-announcement p{margin:0;text-wrap:balance}
.site .s-announcement .spark{margin:0 .6em}
.site .about-grid{display:grid;grid-template-columns:1.1fr 1fr;gap:64px;align-items:center}
.site .about-text .body{font-size:18px;color:var(--muted)}
.site .about-img{aspect-ratio:4/5;border-radius:var(--radius);overflow:hidden;box-shadow:24px 24px 0 var(--soft)}
.site .s-menu{background:var(--surface)}
.site .items{display:grid;grid-template-columns:1fr 1fr;gap:28px 56px;max-width:960px;margin:0 auto}
.site .item-top{display:flex;align-items:baseline;gap:10px;font-size:19px}
.site .item .name{font-weight:600}
.site .item .dots{flex:1;border-bottom:2px dotted var(--line);transform:translateY(-5px)}
.site .item .price{font-weight:600;color:var(--accent);white-space:nowrap}
.site .item .desc{color:var(--muted);margin:4px 0 0;font-size:15px}
.site .gal{display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:220px;gap:14px}
.site .g{border-radius:var(--radius);overflow:hidden}
.site .g0{grid-row:span 2}
/* Fill the grid whatever the photo count: 1 big, 2 side by side, 3-5 with a tall first photo, 6 as two rows of three */
.site .gal.n1{grid-template-columns:1fr;grid-auto-rows:440px}.site .gal.n1 .g0{grid-row:auto}
.site .gal.n2{grid-template-columns:1fr 1fr;grid-auto-rows:340px}.site .gal.n2 .g0{grid-row:auto}
.site .gal.n3{grid-template-columns:2fr 1fr}
.site .gal.n4 .g3{grid-column:span 2}
.site .gal.n6 .g0{grid-row:auto}
.site .gal:has(> .g:only-child){grid-template-columns:minmax(0,720px);justify-content:center;grid-auto-rows:420px}
.site .gal:has(> .g:only-child) .g0{grid-row:auto}
.site .gal:has(> .g:nth-child(2):last-child){grid-template-columns:1fr 1fr;grid-auto-rows:340px}
.site .gal:has(> .g:nth-child(2):last-child) .g0{grid-row:auto}
.site .g img{transition:transform .6s}
.site .g:hover img{transform:scale(1.05)}
.site .s-testimonials{background:var(--soft)}
.site .quotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px}
.site .quote{margin:0;background:var(--surface);padding:28px;border-radius:var(--radius);border:1px solid var(--line)}
.site .quote .stars{color:var(--accent);letter-spacing:3px;margin-bottom:10px}
.site .quote blockquote{margin:0 0 14px;font-size:18px;font-family:var(--hfont)}
.site .quote figcaption{color:var(--muted);font-size:14px}
.site .hours-grid{display:grid;grid-template-columns:1fr 1.2fr;gap:56px;align-items:start}
.site table.hours{width:100%;border-collapse:collapse;font-size:17px;margin-top:12px}
.site table.hours td{padding:11px 0;border-bottom:1px solid var(--line)}
.site table.hours td:last-child{text-align:right;color:var(--muted)}
.site table.hours tr.today td{color:var(--accent);font-weight:700}
.site .visit{display:grid;gap:16px}
.site .addr .big{font-size:22px;font-family:var(--hfont)}
.site .map{width:100%;height:280px;border:0;border-radius:var(--radius);filter:saturate(.85)}
.site .narrow-wrap{max-width:640px}
.site .today-tag{font-size:11px;background:var(--accent);color:var(--on-accent);padding:2px 8px;border-radius:999px;margin-left:8px;vertical-align:2px}
.site .s-map{background:var(--surface)}
.site .map-grid{display:grid;grid-template-columns:1fr 1.4fr;gap:48px;align-items:center}
.site .map-grid .map{height:360px}
.site .map-grid .btn{margin-top:8px}
.site .s-call{background:var(--accent);color:var(--on-accent);padding:56px 0}
.site .s-call h2{color:var(--on-accent);margin:0}
.site .s-call .eyebrow{color:var(--on-accent);opacity:.8}
.site .call-band{display:flex;align-items:center;justify-content:space-between;gap:28px;flex-wrap:wrap}
.site .call-btn{display:flex;align-items:center;gap:16px;background:var(--on-accent);color:var(--accent);padding:16px 28px 16px 18px;border-radius:999px;font-size:24px;font-weight:700;box-shadow:0 14px 30px -12px rgba(0,0,0,.4);transition:transform .2s}
.site .call-btn:hover{transform:scale(1.04)}
.site .call-btn small{display:block;font-size:12px;font-weight:600;opacity:.7;letter-spacing:.06em;text-transform:uppercase}
.site .ring{display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:var(--accent);font-size:24px;animation:ring 2.4s ease-in-out infinite}
@keyframes ring{0%,100%{transform:rotate(0)}5%,15%{transform:rotate(-14deg)}10%,20%{transform:rotate(14deg)}25%{transform:rotate(0)}}
.site .float-call{position:sticky;bottom:20px;float:right;margin:-70px 20px 20px 0;z-index:6;background:var(--accent);color:var(--on-accent);padding:14px 22px;border-radius:999px;font-weight:700;box-shadow:0 14px 30px -10px rgba(0,0,0,.45);animation:pop .4s cubic-bezier(.2,1.4,.4,1)}
@keyframes pop{from{transform:scale(.6);opacity:0}}
.site .contact-card{background:var(--accent);color:var(--on-accent);border-radius:var(--radius);padding:64px 40px;text-align:center}
.site .contact-card h2{color:var(--on-accent)}
.site .contact-card .sub{color:var(--on-accent);opacity:.85}
.site .contact-row{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin:24px 0 28px}
.site .chip{border:1.5px solid color-mix(in srgb,var(--on-accent) 45%,transparent);padding:10px 18px;border-radius:999px}
.site .contact-card .btn{background:var(--on-accent);color:var(--accent)}
.site .foot{border-top:1px solid var(--line);padding:32px 0;color:var(--muted);font-size:14px}
.site .foot-inner{display:flex;gap:24px;align-items:center;flex-wrap:wrap}
.site .foot .logo{font-size:18px;color:var(--text);margin-right:auto}
.site.theme-bold .s-hero h1{letter-spacing:-.04em}
.site.theme-elegant .eyebrow{letter-spacing:.28em}
.site.theme-elegant .s .head h2::after{content:"";display:block;width:56px;height:1px;background:var(--accent);margin:18px auto 0}
.site.theme-playful .quote{transform:rotate(-1deg)}.site.theme-playful .quote:nth-child(2){transform:rotate(1.2deg)}
${SCENE_CSS}
.site .s-pagetitle{padding:56px 0 8px}
.site .s-pagetitle h1{font-size:clamp(36px,5vw,60px);margin-top:10px}
.site .page-back{color:var(--muted);font-size:14px}
${SHOP_CSS}
.site .hero-video{object-fit:cover;width:100%;height:100%}
.site .video-frame{border-radius:var(--radius);overflow:hidden;background:#000;box-shadow:0 30px 60px -30px rgba(0,0,0,.45);aspect-ratio:16/9}
.site .video-frame video{width:100%;height:100%;display:block;object-fit:cover}
.site .s-form{background:var(--surface)}
.site .form-wrap{display:grid;grid-template-columns:1fr 1.3fr;gap:56px;align-items:start}
.site .site-form{display:grid;grid-template-columns:1fr 1fr;gap:14px;background:var(--bg);padding:28px;border-radius:var(--radius);border:1px solid var(--line)}
.site .site-form label{display:grid;gap:6px;font-size:13px;font-weight:600;color:var(--muted)}
.site .site-form .full{grid-column:1/-1}
.site .site-form input,.site .site-form textarea{font:inherit;font-size:16px;color:var(--text);background:var(--surface);border:1.5px solid var(--line);border-radius:calc(var(--radius) * .5);padding:12px 14px;outline:none;transition:border-color .2s,box-shadow .2s;width:100%}
.site .site-form input:focus,.site .site-form textarea:focus{border-color:var(--accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 18%,transparent)}
.site .site-form .btn{grid-column:1/-1;border:0;cursor:pointer;font:inherit;font-weight:700;font-size:16px}
.site .form-status{grid-column:1/-1;margin:0;font-size:14px;min-height:1em}
.site .form-status.ok{color:#15803d}.site .form-status.bad{color:#b91c1c}
@media (max-width:760px){
 .site .about-grid,.site .hours-grid,.site .items,.site .map-grid,.site .form-wrap{grid-template-columns:1fr;gap:32px}
 .site .site-form{grid-template-columns:1fr}
 .site .nav nav{display:none}
 .site .nav .btn.small{display:none}
 .site .gal{grid-template-columns:1fr 1fr;grid-auto-rows:160px}
 .site .s:not(.s-hero):not(.s-announcement):not(.s-call):not(.s-scene){padding:64px 0}
 .site .s-call{padding:40px 0}
 .site .gal.n1{grid-template-columns:1fr;grid-auto-rows:260px}
 .site .gal.n2 .g0,.site .gal.n4 .g0,.site .gal.n6 .g0{grid-row:auto}
 .site .gal.n4 .g3{grid-column:auto}
 .site .s-announcement{padding:10px 0;font-size:14px}
 .site .s-announcement .spark{display:none}
}
.site.narrow .map-grid,.site.narrow .form-wrap,.site.narrow .site-form{grid-template-columns:1fr}
/* ---- Site effects, chosen by voice: none / subtle / lively ---- */
.site.anim-subtle .item,.site.anim-lively .item,.site.anim-subtle .quote,.site.anim-lively .quote{transition:transform .3s,box-shadow .3s}
.site.anim-subtle .item:hover,.site.anim-lively .item:hover{transform:translateY(-3px)}
.site.anim-subtle .quote:hover,.site.anim-lively .quote:hover{transform:translateY(-5px) rotate(0);box-shadow:0 18px 40px -20px rgba(0,0,0,.35)}
.site.anim-subtle .btn:hover,.site.anim-lively .btn:hover{box-shadow:0 0 0 6px color-mix(in srgb,var(--accent) 25%,transparent),0 12px 28px -10px var(--accent)}
.site.reveal .s>.wrap{transition:opacity .8s ease,transform .8s cubic-bezier(.2,.8,.2,1)}
.site.reveal .s:not(.s-hero):not(.in)>.wrap{opacity:0;transform:translateY(28px)}
.site.anim-lively.reveal .s:not(.s-hero):not(.in)>.wrap{transform:translateY(70px) scale(.97)}
.site.reveal .s.in.instant>.wrap{transition:none}
.site.anim-lively .hero-bg{animation:kenburns 16s ease-in-out infinite alternate}
@keyframes kenburns{from{transform:scale(1.04)}to{transform:scale(1.18) translate(-2%,-1.5%)}}
.site.anim-lively .s-hero .hero-inner>*{animation:heroUp 1s cubic-bezier(.2,.8,.2,1) both}
.site.anim-lively .s-hero .hero-inner>:nth-child(2){animation-delay:.12s}.site.anim-lively .s-hero .hero-inner>:nth-child(3){animation-delay:.24s}.site.anim-lively .s-hero .hero-inner>:nth-child(4){animation-delay:.36s}
@keyframes heroUp{from{opacity:0;transform:translateY(30px)}}
.site.anim-lively .s-announcement{overflow:hidden;white-space:nowrap}
.site.anim-lively .s-announcement .wrap{max-width:none;padding:0}
.site.anim-lively .s-announcement p{display:inline-block;padding-left:100%;animation:ticker 14s linear infinite;text-wrap:nowrap}
.site.anim-lively .s-announcement .spark{display:inline}
@keyframes ticker{to{transform:translateX(-100%)}}
.site.anim-lively .g img{transition:transform .8s}.site.anim-lively .g:hover img{transform:scale(1.1) rotate(.5deg)}
.site.narrow .about-grid,.site.narrow .hours-grid,.site.narrow .items{grid-template-columns:1fr;gap:32px}
.site.narrow .nav nav{display:none}
.site.narrow .nav .btn.small{display:none}
.site.narrow .gal{grid-template-columns:1fr 1fr;grid-auto-rows:160px}
.site.narrow .s:not(.s-hero):not(.s-announcement):not(.s-call):not(.s-scene){padding:56px 0}
.site.narrow .s-call{padding:40px 0}
.site.narrow .gal.n1{grid-template-columns:1fr;grid-auto-rows:260px}
.site.narrow .gal.n2 .g0,.site.narrow .gal.n4 .g0,.site.narrow .gal.n6 .g0{grid-row:auto}
.site.narrow .gal.n4 .g3{grid-column:auto}
.site.narrow .s-announcement{padding:10px 0;font-size:14px}
.site.narrow .s-announcement .spark{display:none}
.site.narrow .s-hero h1{font-size:44px}
/* ---- Accessibility ---- */
.site{position:relative}
.site .skip{position:absolute;left:12px;top:12px;z-index:30;background:var(--text);color:var(--bg);padding:10px 16px;border-radius:8px;font-weight:600;text-decoration:none}
.site .skip:not(:focus){clip-path:inset(50%);width:1px;height:1px;padding:0;overflow:hidden;white-space:nowrap}
.site main:focus{outline:none}
.site :is(a,button,input,textarea,select,summary):focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.site :is(.btn,.call-btn,.float-call,.langs a,.a11y-btn):focus-visible{outline-color:var(--text)}
.site.text-large,.site.text-larger,.site.a11y-large{zoom:calc(var(--z,1) * var(--zv,1))}
.site.text-large{--z:1.1}.site.text-larger{--z:1.22}.site.a11y-large{--zv:1.18}
/* !important: the theme colours are set inline on .site */
.site.a11y-contrast{--bg:#fff!important;--surface:#fff!important;--soft:#f1f1f1!important;--text:#000!important;--muted:#1a1a1a!important;--line:#000!important;--accent:#0b4f8a!important;--on-accent:#fff!important}
.site.a11y-contrast a:not(.btn):not(.call-btn):not(.float-call):not(.logo){text-decoration:underline}
.site.a11y-contrast .hero-overlay{background:rgba(0,0,0,.74)}
.site.a11y-contrast :is(.item,.quote,.product,.contact-card,.site-form){border:2px solid #000}
.site.a11y-contrast .item{padding:10px 14px;border-radius:8px}
.site.a11y-still *,.site.a11y-still *::before,.site.a11y-still *::after{animation:none!important;transition:none!important}
.site.a11y-still .s>.wrap{opacity:1!important;transform:none!important}
.site.a11y-still .s-announcement p{padding-left:0!important;white-space:normal!important}
@media (prefers-reduced-motion:reduce){
 .site *,.site *::before,.site *::after{animation:none!important;transition:none!important}
 .site.reveal .s>.wrap{opacity:1!important;transform:none!important}
 .site .s-announcement p{padding-left:0!important;white-space:normal!important}
}
.site .a11y{position:sticky;bottom:20px;float:left;margin:-70px 0 20px 20px;z-index:6}
.site .a11y-btn{width:52px;height:52px;border-radius:999px;border:0;background:var(--text);color:var(--bg);font:700 18px var(--bfont);cursor:pointer;box-shadow:0 10px 26px -10px rgba(0,0,0,.5)}
.site .a11y-panel{position:absolute;bottom:64px;left:0;width:230px;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:14px;padding:12px;box-shadow:0 18px 40px -18px rgba(0,0,0,.4);display:grid;gap:6px}
.site .a11y-panel[hidden]{display:none}
.site .a11y-panel p{margin:0 0 4px;font-size:14px;font-weight:600}
.site .a11y-panel button{min-height:44px;text-align:left;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--text);font:500 15px var(--bfont);cursor:pointer}
.site .a11y-panel button[aria-pressed="true"]{background:var(--text);color:var(--bg);border-color:var(--text)}
`;

// Scroll reveals and parallax for the "subtle" and "lively" effects. Runs in the editor (scrollRoot = the
// preview pane) and on published pages (scrollRoot = null). `seen` keeps already-revealed sections still.
export function activateAnimations(root, scrollRoot, seen) {
  if (!root || !/anim-(subtle|lively)/.test(root.className)) return () => {};
  root.classList.add("reveal");
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    if (seen) seen.add(e.target.dataset.section);
    io.unobserve(e.target);
  }), { root: scrollRoot || null, threshold: 0.12 });
  root.querySelectorAll(".s").forEach((sec) => {
    if (seen && seen.has(sec.dataset.section)) sec.classList.add("in", "instant");
    else io.observe(sec);
  });
  if (!root.classList.contains("anim-lively")) return () => io.disconnect();
  const bg = root.querySelector(".hero-bg");
  const target = scrollRoot || window;
  const onScroll = () => { if (bg) bg.style.translate = `0 ${(scrollRoot ? scrollRoot.scrollTop : window.scrollY) * 0.35}px`; };
  target.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  return () => { io.disconnect(); target.removeEventListener("scroll", onScroll); };
}

// Contact forms post to the Spoken API; the owner sees messages live in the editor.
// The visitor accessibility button: bigger text, high contrast, less motion. Remembered on this device.
export function wireA11y(root) {
  const site = root?.matches?.(".site") ? root : root?.querySelector(".site");
  const box = site?.querySelector(".a11y");
  if (!box) return;
  const btn = box.querySelector(".a11y-btn"), panel = box.querySelector(".a11y-panel");
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("spoken-a11y") || "{}"); } catch { /* storage unavailable */ }
  const apply = () => box.querySelectorAll("[data-a11y]").forEach((b) => { const on = !!saved[b.dataset.a11y]; b.setAttribute("aria-pressed", String(on)); site.classList.toggle(`a11y-${b.dataset.a11y}`, on); });
  apply();
  btn.addEventListener("click", () => { const open = panel.hidden; panel.hidden = !open; btn.setAttribute("aria-expanded", String(open)); if (open) panel.querySelector("button")?.focus(); });
  box.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.focus(); } });
  panel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a11y]"); if (!b) return;
    saved[b.dataset.a11y] = !saved[b.dataset.a11y];
    try { localStorage.setItem("spoken-a11y", JSON.stringify(saved)); } catch { /* storage unavailable */ }
    apply();
  });
}

export function wireForms(root, apiBase = "") {
  root?.querySelectorAll("form.site-form").forEach((f) => f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = f.querySelector(".form-status");
    const data = Object.fromEntries(new FormData(f));
    data.site = f.dataset.site;
    status.textContent = "Sending…"; status.className = "form-status";
    try {
      const r = await fetch(apiBase + "/api/messages", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }).then((r) => r.json());
      status.textContent = r.message; status.className = "form-status " + (r.ok ? "ok" : "bad");
      if (r.ok) f.reset();
    } catch { status.textContent = "Couldn't send. Please try again."; status.className = "form-status bad"; }
  }));
}

// "9am – 5pm" -> ["09:00", "17:00"]; anything it can't read (e.g. "By appointment") -> null.
function parseHours(v) {
  const m = String(v || "").toLowerCase().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\s*(?:–|—|-|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/);
  if (!m) return null;
  // With no am/pm, opening is morning (12 = noon) and closing is afternoon/evening: "9 to 5" = 09:00–17:00.
  const to24 = (h, min, ap) => { const x = (Number(h) % 12) + (ap.replace(/\./g, "") === "pm" ? 12 : 0); return x > 23 || Number(min || 0) > 59 ? null : `${String(x).padStart(2, "0")}:${min || "00"}`; };
  const opens = to24(m[1], m[2], m[3] || (Number(m[1]) === 12 ? "pm" : "am"));
  const closes = to24(m[4], m[5], m[6] || "pm");
  return opens && closes ? [opens, closes] : null;
}

// What search engines and link previews read: description, social card, and a LocalBusiness record
// (name, address, phone, hours) so the business can show up properly in Google Search and Maps.
export function seoHead(site) {
  const b = site.business;
  const origin = site.published?.url ? new URL(site.published.url).origin : "";
  const abs = (u) => (!u ? "" : /^https?:/.test(u) ? u : origin + u);
  const hero = site.sections.find((s) => s.type === "hero");
  const image = abs(photo(hero?.poster || hero?.image, 1200));
  const place = [b.type, b.city].filter(Boolean).join(" in ");
  const desc = [b.tagline, place && `${b.name} — ${place}.`].filter(Boolean).join(" ").slice(0, 300);
  const DAY = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
  const hours = Object.entries(b.hours || {}).map(([d, v]) => [DAY[d], parseHours(v)]).filter(([d, h]) => d && h)
    .map(([d, [opens, closes]]) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: d, opens, closes }));
  const menu = site.sections.find((s) => s.type === "menu");
  const ld = {
    "@context": "https://schema.org", "@type": "LocalBusiness", name: b.name, description: desc,
    ...(site.published?.url ? { url: site.published.url } : {}), ...(image ? { image } : {}),
    ...(b.phone ? { telephone: b.phone } : {}), ...(b.email ? { email: b.email } : {}),
    ...(b.address || b.city ? { address: { "@type": "PostalAddress", ...(b.address ? { streetAddress: b.address } : {}), ...(b.city ? { addressLocality: b.city } : {}) } } : {}),
    ...(hours.length ? { openingHoursSpecification: hours } : {}),
    ...(menu?.items?.length ? { makesOffer: menu.items.slice(0, 20).map((i) => ({ "@type": "Offer", name: i.name, ...(i.description ? { description: i.description } : {}), ...(/\d/.test(i.price) ? { price: String(i.price).match(/\d+(?:\.\d+)?/)[0], priceCurrency: "CAD" } : {}) })) } : {}),
  };
  return `<title>${esc(b.name)}${place ? ` · ${esc(place)}` : ""}</title>
<meta name="description" content="${esc(desc)}"><meta name="robots" content="index,follow">
${site.published?.url ? `<link rel="canonical" href="${esc(site.published.url)}"><meta property="og:url" content="${esc(site.published.url)}">` : ""}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(b.name)}"><meta property="og:title" content="${esc(b.name)}"><meta property="og:description" content="${esc(desc)}">
${image ? `<meta property="og:image" content="${esc(image)}"><meta name="twitter:card" content="summary_large_image">` : ""}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`;
}

// Counts taps on the call and directions buttons of a published page (for "how many people called this week?").
function trackTaps(slug) {
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a");
    if (!a) return;
    const kind = a.href.startsWith("tel:") ? "call" : /google\.com\/maps\/dir/.test(a.href) ? "directions" : null;
    if (kind) navigator.sendBeacon(`/api/track?e=${kind}&s=${encodeURIComponent(slug)}`);
  }, true);
}

export function renderDocument(site, lang, page) {
  const slug = site.published?.slug || "";
  const code = lang && site.translations?.[lang] ? lang : "en";
  const url = site.published?.url;
  const alts = url && site.translations ? ["en", ...Object.keys(site.translations)].map((c) => `<link rel="alternate" hreflang="${esc(c)}" href="${esc(c === "en" ? url : `${url}?lang=${c}`)}">`).join("") : "";
  return `<!doctype html><html lang="${esc(code)}" dir="${isRtl(code) ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${seoHead(code === "en" ? site : translateSite(site, site.translations[code].texts || {}))}${alts}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="${FONTS_URL}">
<style>html,body{margin:0;scroll-behavior:smooth}${SITE_CSS}</style></head><body>${renderBody(site, code === "en" ? null : code, page)}
<script>(${activateAnimations.toString()})(document.querySelector(".site"), null, null);(${wireForms.toString()})(document.querySelector(".site"), "");(${wireShop.toString()})(document.querySelector(".site"), ${JSON.stringify(slug)} || location.pathname.split("/").pop(), "", "pub");(${wireA11y.toString()})(document.querySelector(".site"));(${trackTaps.toString()})(${JSON.stringify(slug)} || location.pathname.split("/").pop());</script></body></html>`;
}
