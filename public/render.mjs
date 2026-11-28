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
  elegant: { label: "Elegant", bg: "#faf8f4", surface: "#ffffff", text: "#141414", muted: "#6b6559", accent: "#9c7c3c", onAccent: "#fff", soft: "#f1ebdf", line: "#e5dccb", hfont: "'Playfair Display', Georgia, serif", bfont: "'Lato', system-ui, sans-serif", hweight: 400, radius: "0px", transform: "none", spacing: "0", overlay: "linear-gradient(180deg, rgba(10,10,10,.3), rgba(10,10,10,.75))" },
  playful: { label: "Playful", bg: "#fff6fa", surface: "#ffffff", text: "#3a2340", muted: "#86698b", accent: "#e8459a", onAccent: "#fff", soft: "#fde0ef", line: "#f6cfe2", hfont: "'Fredoka', system-ui, sans-serif", bfont: "'Nunito', system-ui, sans-serif", hweight: 600, radius: "28px", transform: "none", spacing: "-0.01em", overlay: "linear-gradient(180deg, rgba(90,20,70,.2), rgba(90,20,70,.7))" },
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
  const attrs = `class="s s-${s.type}" data-section="${esc(s.id)}" data-label="${LABELS[s.type] || s.type}" id="${esc(s.type)}"`;
  switch (s.type) {
    case "hero": return `<section ${attrs}>
      ${s.video ? `<video class="hero-bg hero-video" autoplay muted loop playsinline ${s.poster ? `poster="${esc(s.poster)}"` : ""} src="${esc(s.video)}"></video>` : `<div class="hero-bg" style="background-image:url('${photo(s.image)}')"></div>`}<div class="hero-overlay"></div>${s.scene ? renderScene(s.scene, "header") : ""}
      <div class="wrap hero-inner">
        <p class="eyebrow">${esc([b.type, b.city].filter(Boolean).join(" · "))}</p>
        <h1>${esc(s.heading)}</h1>
        ${s.subheading ? `<p class="lead">${esc(s.subheading)}</p>` : ""}
        ${s.button ? `<a class="btn" href="#contact">${esc(s.button)}</a>` : ""}
      </div></section>`;
    case "announcement": return `<section ${attrs}><div class="wrap"><p>✦&nbsp; ${esc(s.text)} &nbsp;✦</p></div></section>`;
    case "about": return `<section ${attrs}><div class="wrap about-grid">
      <div class="about-text"><p class="eyebrow">About</p><h2>${esc(s.heading)}</h2><div class="body">${paras(s.body)}</div></div>
      ${s.image ? `<div class="about-img"><img src="${photo(s.image, 1000)}" alt=""></div>` : ""}
      </div></section>`;
    case "menu": return `<section ${attrs}><div class="wrap">
      <div class="head"><h2>${esc(s.heading)}</h2>${s.subheading ? `<p class="sub">${esc(s.subheading)}</p>` : ""}</div>
      <div class="items">${(s.items || []).map((i, k) => `<div class="item" style="--i:${k}"><div class="item-top"><span class="name">${esc(i.name)}</span><span class="dots"></span><span class="price">${esc(i.price)}</span></div>${i.description ? `<p class="desc">${esc(i.description)}</p>` : ""}</div>`).join("")}</div>
      </div></section>`;
    case "gallery": return `<section ${attrs}><div class="wrap">
      <div class="head"><h2>${esc(s.heading)}</h2></div>
      <div class="gal">${(s.images || []).slice(0, 6).map((id, k) => `<div class="g g${k}" style="--i:${k}"><img src="${photo(id, 900)}" alt="" loading="lazy"></div>`).join("")}</div>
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

// Visitor voice assistant: a mic button that answers visitors' questions out loud.
function renderAssistant(site) {
  return `<div class="ask" data-greeting="${esc(site.assistant.greeting || "")}">
    <div class="ask-box" hidden>
      <button class="ask-close" type="button" aria-label="Close">×</button>
      <p class="ask-q"></p><p class="ask-a" aria-live="polite"></p>
      <form class="ask-type"><input name="q" maxlength="300" placeholder="Or type a question" aria-label="Type a question"><button type="submit">Ask</button></form>
    </div>
    <button class="ask-btn" type="button" aria-label="Ask us a question by voice"><span class="ask-mic"></span><span class="ask-label">Ask us</span></button>
  </div>`;
}

// Browser side of the assistant. Self-contained: published pages embed it with toString().
export function wireAssistant(root, slug, apiBase = "") {
  const box = root?.querySelector(".ask");
  if (!box) return;
  const btn = box.querySelector(".ask-btn"), panel = box.querySelector(".ask-box");
  const qEl = box.querySelector(".ask-q"), aEl = box.querySelector(".ask-a"), label = box.querySelector(".ask-label");
  const form = box.querySelector(".ask-type");
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const voiceOk = !!Rec && window.isSecureContext;
  let rec = null, state = "idle";
  const set = (s) => { state = s; box.dataset.state = s; label.textContent = { idle: "Ask us", listening: "Listening…", thinking: "Thinking…", answering: "Stop" }[s]; };
  const open = () => { panel.hidden = false; };
  const say = (text) => {
    aEl.textContent = text;
    if (!window.speechSynthesis) return set("idle");
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = document.documentElement.lang || "en";
    u.onend = u.onerror = () => { if (state === "answering") set("idle"); };
    set("answering");
    speechSynthesis.speak(u);
  };
  const ask = async (question) => {
    qEl.textContent = `“${question}”`;
    aEl.textContent = "";
    set("thinking");
    const d = new Date();
    try {
      const r = await fetch(apiBase + "/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug, question, day: (d.getDay() + 6) % 7, minutes: d.getHours() * 60 + d.getMinutes() }) }).then((r) => r.json());
      say(r.answer || "Sorry, something went wrong. Please try again.");
    } catch { say("Sorry, I couldn't reach the shop just now. Please try again."); }
  };
  const listen = () => {
    rec = new Rec();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalText = "";
    rec.onresult = (e) => {
      const r = [...e.results];
      qEl.textContent = r.map((x) => x[0].transcript).join(" ");
      finalText = r.filter((x) => x.isFinal).map((x) => x[0].transcript).join(" ").trim();
    };
    rec.onerror = (e) => {
      set("idle");
      if (e.error === "not-allowed" || e.error === "service-not-allowed") aEl.textContent = "Microphone access is blocked. You can type your question instead.";
      else if (e.error === "no-speech") aEl.textContent = "I didn't hear anything. Tap the mic and ask again.";
    };
    rec.onend = () => { rec = null; if (state === "listening") { if (finalText) ask(finalText); else set("idle"); } };
    qEl.textContent = ""; aEl.textContent = box.dataset.greeting || "";
    set("listening");
    rec.start();
  };
  btn.addEventListener("click", () => {
    open();
    if (state === "listening") { rec?.stop(); return; }
    if (state === "answering") { window.speechSynthesis?.cancel(); set("idle"); return; }
    if (state === "thinking") return;
    if (voiceOk) listen();
    else { aEl.textContent = box.dataset.greeting || "Type your question below."; form.q.focus(); }
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); const q = form.q.value.trim(); if (q && state !== "thinking") { form.q.value = ""; ask(q); } });
  box.querySelector(".ask-close").addEventListener("click", () => { rec?.abort(); window.speechSynthesis?.cancel(); panel.hidden = true; set("idle"); });
  if (!voiceOk) box.classList.add("no-voice");
  set("idle");
}

export function renderBody(site) {
  const b = site.business;
  const navLinks = site.sections.filter((s) => s.type in NAV).map((s) => `<a href="#${s.type}">${esc(NAV[s.type] || (s.heading && s.heading.length <= 14 ? s.heading : "Menu"))}</a>`).join("");
  const cta = site.sections.find((s) => s.type === "hero")?.button;
  return `<div class="site theme-${esc(site.theme)} anim-${esc(site.animation || "none")}" style="${themeVars(site.theme, site.colors)}">
  <header class="nav"><div class="wrap nav-inner"><a class="logo" href="#">${esc(b.name)}</a><nav>${navLinks}</nav>${cta ? `<a class="btn small" href="#contact">${esc(cta)}</a>` : ""}</div></header>
  ${site.sections.map((s) => section(s, site)).join("\n")}
  ${site.assistant?.enabled ? renderAssistant(site) : ""}
  ${site.sections.some((s) => s.type === "call") && b.phone ? `<a class="float-call" href="tel:${esc(b.phone.replace(/[^+\d]/g, ""))}">📞 Call now</a>` : ""}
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
.site .nav-inner{display:flex;align-items:center;gap:28px;height:68px}
.site .nav .logo{font-size:22px;margin-right:auto}
.site .nav nav{display:flex;gap:22px;font-size:15px;color:var(--muted)}
.site .nav nav a:hover{color:var(--text)}
.site .s-hero{min-height:clamp(460px,72vh,760px);display:flex;align-items:flex-end;padding:0;color:#fff;overflow:hidden}
.site .hero-bg{position:absolute;inset:0;background-size:cover;background-position:center;transform:scale(1.03);transition:background-image .6s}
.site .hero-overlay{position:absolute;inset:0;background:var(--overlay)}
.site .hero-inner{position:relative;z-index:2;padding-top:120px;padding-bottom:96px;width:100%}
.site .s-hero .eyebrow{color:#fff;opacity:.85}
.site .s-hero h1{font-size:clamp(44px,7vw,92px);max-width:900px;color:#fff}
.site .s-hero .lead{font-size:clamp(18px,2vw,22px);max-width:620px;opacity:.92;margin:20px 0 32px}
.site .s-announcement{background:var(--accent);color:var(--on-accent);padding:14px 0;text-align:center;font-weight:600;letter-spacing:.02em}
.site .s-announcement p{margin:0}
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
/* ---- Visitor voice assistant ---- */
.site .ask{position:sticky;bottom:20px;height:0;z-index:7;font-family:var(--bfont)}
.site .ask-btn{position:absolute;left:20px;bottom:0;display:flex;align-items:center;gap:10px;border:0;cursor:pointer;font:inherit;font-weight:700;font-size:15px;background:var(--accent);color:var(--on-accent);padding:12px 20px 12px 14px;border-radius:999px;box-shadow:0 14px 30px -10px rgba(0,0,0,.45);animation:pop .4s cubic-bezier(.2,1.4,.4,1)}
.site .ask-mic{width:26px;height:26px;border-radius:50%;background:var(--on-accent);position:relative;flex:none}
.site .ask-mic::before{content:"";position:absolute;left:9px;top:5px;width:8px;height:12px;border-radius:5px;background:var(--accent)}
.site .ask-mic::after{content:"";position:absolute;left:12px;top:17px;width:2px;height:4px;background:var(--accent)}
.site .ask[data-state="listening"] .ask-mic{animation:askPulse 1.1s ease-in-out infinite}
.site .ask[data-state="thinking"] .ask-mic{animation:askSpin 1s linear infinite;border:3px solid var(--on-accent);border-top-color:transparent;background:transparent}
.site .ask[data-state="thinking"] .ask-mic::before,.site .ask[data-state="thinking"] .ask-mic::after{display:none}
@keyframes askPulse{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--on-accent) 70%,transparent)}50%{box-shadow:0 0 0 9px transparent}}
@keyframes askSpin{to{transform:rotate(360deg)}}
.site .ask-box{position:absolute;left:20px;bottom:64px;width:min(340px,calc(100vw - 40px));background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:calc(var(--radius) * .6 + 8px);padding:18px 18px 14px;box-shadow:0 24px 50px -20px rgba(0,0,0,.45);animation:pop .3s cubic-bezier(.2,1.4,.4,1)}
.site .ask-box[hidden]{display:none}
.site .ask-q{color:var(--muted);font-size:14px;margin:0 22px 6px 0;min-height:1em}
.site .ask-a{font-size:17px;line-height:1.45;margin:0 0 12px;min-height:1.4em}
.site .ask-close{position:absolute;top:8px;right:10px;border:0;background:none;color:var(--muted);font-size:22px;cursor:pointer;line-height:1}
.site .ask-type{display:flex;gap:8px}
.site .ask-type input{flex:1;min-width:0;font:inherit;font-size:15px;color:var(--text);background:var(--bg);border:1.5px solid var(--line);border-radius:999px;padding:9px 14px;outline:none}
.site .ask-type input:focus{border-color:var(--accent)}
.site .ask-type button{border:0;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:700;border-radius:999px;padding:9px 16px;cursor:pointer}
@media (max-width:760px){
 .site .about-grid,.site .hours-grid,.site .items,.site .map-grid,.site .form-wrap{grid-template-columns:1fr;gap:32px}
 .site .site-form{grid-template-columns:1fr}
 .site .nav nav{display:none}
 .site .gal{grid-template-columns:1fr 1fr;grid-auto-rows:160px}
 .site .s{padding:64px 0}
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
.site.anim-lively .s-announcement p{display:inline-block;padding-left:100%;animation:ticker 14s linear infinite}
@keyframes ticker{to{transform:translateX(-100%)}}
.site.anim-lively .g img{transition:transform .8s}.site.anim-lively .g:hover img{transform:scale(1.1) rotate(.5deg)}
.site.narrow .about-grid,.site.narrow .hours-grid,.site.narrow .items{grid-template-columns:1fr;gap:32px}
.site.narrow .nav nav{display:none}
.site.narrow .gal{grid-template-columns:1fr 1fr;grid-auto-rows:160px}
.site.narrow .s{padding:56px 0}
.site.narrow .s-hero h1{font-size:44px}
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

export function renderDocument(site) {
  const b = site.business;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(b.name)}</title><meta name="description" content="${esc(b.tagline || `${b.type} in ${b.city}`)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="${FONTS_URL}">
<style>html,body{margin:0;scroll-behavior:smooth}${SITE_CSS}</style></head><body>${renderBody(site)}
<script>(${activateAnimations.toString()})(document.querySelector(".site"), null, null);(${wireForms.toString()})(document.querySelector(".site"), "");(${wireShop.toString()})(document.querySelector(".site"), ${JSON.stringify(site.published?.slug || "")} || location.pathname.split("/").pop(), "");(${wireAssistant.toString()})(document.querySelector(".site"), ${JSON.stringify(site.published?.slug || "")} || location.pathname.split("/").pop(), "");</script></body></html>`;
}
