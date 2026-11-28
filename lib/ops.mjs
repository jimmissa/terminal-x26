// Every change to a site goes through one of these operations. Each takes the current site
// and the tool arguments, changes a copy, and says in plain words what it did.
import { starterSite, sectionDefaults, newId, slugify } from "./templates.mjs";
import { findPhotos, PHOTOS } from "./photos.mjs";
import { bannerExpired, textsToTranslate, isRtl, menuItems, menuKey, sitePages } from "../public/render.mjs";

export const SECTION_TYPES = ["hero", "announcement", "about", "menu", "gallery", "testimonials", "hours", "map", "call", "scene", "video", "form", "shop", "contact"];
export const THEMES = ["warm", "fresh", "bold", "elegant", "playful", "minimal", "ocean"];
export const LABEL = { hero: "Header", announcement: "Banner", about: "About", menu: "Menu", gallery: "Gallery", testimonials: "Reviews", hours: "Opening hours", map: "Map", call: "Click-to-call", scene: "Animated scene", video: "Video", form: "Contact form", shop: "Shop", contact: "Contact" };

const TYPE_WORDS = {
  hero: ["hero", "header", "landing", "top", "banner image", "headline", "title", "intro", "cover", "main"],
  announcement: ["announcement", "banner", "notice", "promo", "promotion", "alert", "sale"],
  about: ["about", "story", "who we are", "mission", "bio"],
  shop: ["shop", "store", "products", "product", "merch", "buy", "online store", "cart", "checkout"],
  menu: ["menu", "services", "service", "pricing", "prices", "price", "offer", "classes", "memberships", "packages", "list"],
  gallery: ["gallery", "photos", "pictures", "images", "portfolio"],
  testimonials: ["testimonials", "reviews", "review", "quotes", "feedback"],
  map: ["map", "google", "location", "directions", "find us", "address", "where"],
  form: ["form", "enquir", "inquir", "message box", "send us", "sign up", "signup"],
  video: ["video", "trailer", "clip", "film", "reel"],
  call: ["call", "phone", "dial", "ring"],
  scene: ["scene", "animated", "animation strip", "cars", "road", "traffic", "planes", "bubbles", "petals", "waves", "sparkles", "steam"],
  hours: ["hours", "opening", "open", "schedule", "times"],
  contact: ["contact", "footer", "get in touch", "email", "booking", "reach"],
};
const THEME_WORDS = {
  warm: ["warm", "cozy", "cosy", "rustic", "homey", "earthy", "orange", "terracotta", "inviting"],
  fresh: ["fresh", "green", "natural", "organic", "calm green", "garden", "sage"],
  bold: ["bold", "dark", "darker", "night", "edgy", "modern", "black", "punchy", "loud", "sporty"],
  elegant: ["elegant", "fancy", "luxury", "luxurious", "classy", "upscale", "gold", "sophisticated", "premium"],
  playful: ["playful", "fun", "cute", "pink", "colourful", "colorful", "bright", "friendly", "pastel"],
  minimal: ["minimal", "clean", "simple", "plain", "white", "professional", "neutral"],
  ocean: ["ocean", "blue", "calm", "medical", "trustworthy", "cool", "clinic", "sea"],
};

class OpError extends Error {}
const fail = (m) => { throw new OpError(m); };
const clone = (x) => structuredClone(x);
const label = (s) => s.heading ? `${LABEL[s.type]} (“${s.heading}”)` : LABEL[s.type];

export function resolveType(word) {
  const w = String(word || "").toLowerCase().trim();
  if (SECTION_TYPES.includes(w)) return w;
  let best = null;
  for (const [type, words] of Object.entries(TYPE_WORDS)) {
    for (const x of words) {
      const re = new RegExp(`\\b${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "g");
      for (const m of w.matchAll(re)) {
        const end = m.index + x.length;
        if (!best || end > best.end || (end === best.end && x.length > best.len)) best = { type, end, len: x.length };
      }
    }
  }
  return best ? best.type : null;
}

export function resolveTheme(word) {
  const w = String(word || "").toLowerCase();
  if (THEMES.includes(w)) return w;
  for (const [theme, words] of Object.entries(THEME_WORDS)) if (words.some((x) => w.includes(x))) return theme;
  return null;
}

// Find a section from loose words: an id, a type ("the menu"), a heading word, or "that"/"it" for the last one changed.
export function findSection(site, ref) {
  const secs = site.sections;
  if (!secs.length) fail("The site has no sections yet.");
  const r = String(ref || "").toLowerCase().trim();
  if (!r || ["that", "it", "this", "that section", "this section", "last"].includes(r)) {
    const last = secs.find((s) => s.id === site.lastChange?.sectionId);
    if (last) return last;
    if (!r) fail("Which section? Say the menu, the about section, the header and so on.");
  }
  const byId = secs.find((s) => s.id === r);
  if (byId) return byId;
  const byHeading = secs.find((s) => s.heading && r.length > 3 && (s.heading.toLowerCase().includes(r) || r.includes(s.heading.toLowerCase())));
  if (byHeading) return byHeading;
  const type = resolveType(r);
  if (type) {
    const s = secs.find((x) => x.type === type);
    if (s) return s;
    fail(`There's no ${LABEL[type]} section yet. You can add one.`);
  }
  if (/first/.test(r)) return secs[0];
  if (/last|bottom|end/.test(r)) return secs[secs.length - 1];
  fail(`I couldn't find a section called “${ref}”. Sections: ${secs.map(label).join(", ")}.`);
}

function insertAt(site, section, position) {
  const secs = site.sections;
  const p = String(position ?? "").toLowerCase();
  let i;
  if (p === "top" || p === "first" || p === "start") i = section.type === "hero" ? 0 : Math.min(1, secs.length);
  else if (p === "" || p === "bottom" || p === "end" || p === "last") {
    const contactIdx = secs.findIndex((s) => s.type === "contact");
    i = section.type !== "contact" && contactIdx >= 0 ? contactIdx : secs.length;
  } else if (/^(after|below|under) /.test(p)) i = secs.indexOf(findSection(site, p.replace(/^\w+ /, ""))) + 1;
  else if (/^(before|above) /.test(p)) i = secs.indexOf(findSection(site, p.replace(/^\w+ /, "")));
  else if (/^\d+$/.test(p)) i = Math.max(0, Math.min(secs.length, Number(p) - 1));
  else i = secs.length;
  if (section.type === "announcement" && p === "") i = secs[0]?.type === "hero" ? 0 : 0;
  secs.splice(i, 0, section);
}

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY_NAMES = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
function parseDays(days) {
  const out = new Set();
  for (const d of [].concat(days || [])) {
    const w = String(d).toLowerCase();
    if (/every|all|daily/.test(w)) DAY_KEYS.forEach((k) => out.add(k));
    else if (/weekday/.test(w)) DAY_KEYS.slice(0, 5).forEach((k) => out.add(k));
    else if (/weekend/.test(w)) ["sat", "sun"].forEach((k) => out.add(k));
    else {
      const found = [...w.matchAll(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*/g)].map((m) => m[1]);
      if (found.length === 2 && /\b(to|through|thru|until|till)\b|[-–—]/.test(w)) {
        let i = DAY_KEYS.indexOf(found[0]); const end = DAY_KEYS.indexOf(found[1]);
        for (let n = 0; n < 7; n++) { out.add(DAY_KEYS[i]); if (i === end) break; i = (i + 1) % 7; }
      } else found.forEach((k) => out.add(k));
    }
  }
  return [...out];
}

export const OPS = {
  create_site(site, a) {
    const next = starterSite(a);
    return { site: next, summary: `Built a ${next.business.type} site for ${next.business.name}`, sectionId: next.sections[0].id };
  },

  add_section(site, a) {
    const type = resolveType(a.type) || fail(`I can add these sections: ${SECTION_TYPES.map((t) => LABEL[t]).join(", ")}.`);
    const b = site.business;
    for (const f of ["phone", "email", "address"]) if (a[f]) b[f] = a[f];
    let note = "";
    if (type === "call" && !b.phone) { b.phone = "(905) 555-0142"; note = " (placeholder number — say your real one to change it)"; }
    if (type === "map" && !b.address && !b.city) note = " (say your street address to pin it exactly)";
    if (type === "contact" && !b.phone && !b.email) { b.email = `hello@${slugify(b.name)}.ca`; note = " (placeholder email — say your real one to change it)"; }
    if (site.sections.some((x) => x.type === type) && ["map", "call", "hours", "contact", "form"].includes(type)) fail(`There's already a ${LABEL[type]} section.`);
    if (type === "video" && !a.video) fail("Upload a video first — say “use the newest video in my Downloads” or drag one into the editor.");
    if (type === "scene") fail("Say which scene: road, sky, coffee, petals, bubbles, waves or sparkles.");
    const s = { id: newId(type), type, ...sectionDefaults(type, site) };
    if (type === "shop") Object.assign(s, { heading: "Shop", subheading: "Order online, pick up in store or get it delivered.", products: [] });
    if (type === "testimonials" && !(Array.isArray(a.items) && a.items.length)) note = " (sample quotes — tell me real ones to replace them)";
    if (type === "hours") note = " (sample hours — say your real ones, e.g. “weekdays 8 to 6”)";
    if (a.heading) s.heading = a.heading;
    if (a.subheading !== undefined) s.subheading = a.subheading;
    if (a.body) type === "announcement" ? (s.text = a.body) : (s.body = a.body);
    if (a.text) s.text = a.text;
    if (type === "announcement" && a.until) { s.until = parseUntil(a.until); note += ` — shows until ${untilLabel(s.until)}, then hides itself`; }
    if (Array.isArray(a.items) && a.items.length) s.items = normItems(type, a.items);
    if (a.photo && ("image" in s)) s.image = a.photo;
    else if (a.photo && type === "gallery") s.images = [a.photo, ...(s.images || [])].slice(0, 6);
    else if (a.image_query && "image" in s) s.image = findPhotos(a.image_query, 1)[0] || s.image;
    if ((a.page || a.own_page) && type !== "hero" && type !== "announcement") s.page = slugify(typeof a.page === "string" && !/^(own|new|separate)/i.test(a.page) ? a.page : (s.heading && s.heading.length <= 18 ? s.heading : LABEL[type])).slice(0, 30);
    insertAt(site, s, a.position);
    if (s.page) { const nm = typeof a.page === "string" && !/^(own|new|separate)/i.test(a.page) ? a.page : (s.heading && s.heading.length <= 18 ? s.heading : LABEL[type]); s.page = rememberPage(site, nm); return { summary: `Added ${label(s)} on its own page: ${pageName(site, s.page)}`, sectionId: s.id }; }
    return { summary: `Added ${type === "map" ? "Google Maps" : type === "call" ? "click-to-call" : label(s)}${note}`, sectionId: s.id };
  },

  remove_section(site, a) {
    const s = findSection(site, a.section);
    if (s.type === "hero" && site.sections.filter((x) => x.type === "hero").length === 1) fail("The header is the base of the site, so I kept it. To clear everything else, say “start over”.");
    site.sections = site.sections.filter((x) => x !== s);
    return { summary: `Removed ${label(s)}`, sectionId: null };
  },

  edit_section(site, a) {
    const s = findSection(site, a.section);
    const changed = [];
    if (a.button_link) {
      const l = String(a.button_link).trim();
      const page = (site.pages || []).find((p) => p.slug === pageSlug(l) || p.label.toLowerCase() === l.toLowerCase()) || (site.sections.some((x) => x.page === pageSlug(l)) ? { slug: pageSlug(l) } : null);
      if (/^https?:\/\//i.test(l)) s.buttonLink = l;
      else if (page) s.buttonLink = `page:${page.slug}`;
      else if (/^(none|default|auto|reset)$/i.test(l)) delete s.buttonLink;
      else { const t = resolveType(l); if (t && site.sections.some((x) => x.type === t)) s.buttonLink = `#${t}`; else fail(`I couldn't find a page or section called “${l}”.`); }
      changed.push("button link");
    }
    for (const f of ["heading", "subheading", "body", "button", "text"]) {
      if (a[f] === undefined || a[f] === null) continue;
      if (f === "body" && s.type === "announcement") { s.text = a[f]; changed.push("text"); continue; }
      s[f] = a[f];
      changed.push(f);
    }
    if (a.until !== undefined && a.until !== null && a.until !== "") {
      if (s.type !== "announcement") fail("Only banners can have an end date.");
      if (/^(none|never|forever|always|no end|remove)$/i.test(String(a.until).trim())) { delete s.until; changed.push("end date (removed — it now stays up)"); }
      else { s.until = parseUntil(a.until); changed.push(`end date (shows until ${untilLabel(s.until)})`); }
    }
    if (!changed.length) fail("Tell me what to change: the heading, subheading, body text or button.");
    if (s.type === "hero" && a.heading && site.business && a.update_business_name) site.business.name = a.heading;
    return { summary: `Updated the ${changed.join(" and ")} of ${LABEL[s.type]}`, sectionId: s.id };
  },

  set_items(site, a) {
    if (!Array.isArray(a.items)) a.items = typeof a.items === "string" && a.items.trim() ? a.items.split(/\s*(?:,|\band\b)\s*/).filter(Boolean) : fail("List the items to add.");
    let s;
    try { s = findSection(site, a.section || "menu"); }
    catch (e) {
      const t = resolveType(a.section || "menu");
      if (!["menu", "testimonials"].includes(t)) throw e;
      s = { id: newId(t), type: t, ...sectionDefaults(t, site), items: [] };
      insertAt(site, s, "");
      a.mode = "replace";
    }
    if (!["menu", "testimonials"].includes(s.type)) fail("Only the Menu/Services and Reviews sections have items.");
    const items = normItems(s.type, a.items || []);
    if (!items.length) fail("No items given.");
    if (a.mode === "append") s.items = [...(s.items || []), ...items];
    else s.items = items;
    return { summary: a.mode === "append" ? `Added ${items.map((i) => i.name || "a review").join(", ")} to ${LABEL[s.type]}` : `Replaced ${LABEL[s.type]} items (${items.length})`, sectionId: s.id };
  },

  edit_item(site, a) {
    const s = findSection(site, a.section || "menu");
    const items = s.items || fail("That section has no items.");
    const q = String(a.item || "").toLowerCase().trim().replace(/^(the|our|a|an|my)\s+/, "");
    if (!q) fail("Which item?");
    const stem = q.replace(/(es|s)$/, "");
    const it = items.find((i) => (i.name || i.author || "").toLowerCase().includes(q)) || items.find((i) => stem.length > 2 && (i.name || i.author || "").toLowerCase().includes(stem)) || fail(`No item matching “${a.item}”. Items: ${items.map((i) => i.name || i.author).join(", ")}.`);
    if (a.remove) { s.items = items.filter((i) => i !== it); return { summary: `Removed ${it.name || "that review"}`, sectionId: s.id }; }
    for (const f of ["name", "description", "price", "quote", "author"]) if (a[f] !== undefined) it[f] = a[f];
    return { summary: `Updated ${it.name || it.author}${a.price ? ` — now ${a.price}` : ""}`, sectionId: s.id };
  },

  // "Raise all prices 5%", "take $1 off every drink", "shop prices down 10%".
  adjust_prices(site, a) {
    const pct = a.percent === undefined || a.percent === null || a.percent === "" ? null : Number(String(a.percent).replace(/[%\s]/g, ""));
    const amt = a.amount === undefined || a.amount === null || a.amount === "" ? null : parsePrice(a.amount) * (/^\s*-/.test(String(a.amount)) ? -1 : 1);
    if ((pct === null || !isFinite(pct)) && (amt === null || !isFinite(amt))) fail("By how much? Say a percent (5% up, 10% down) or an amount ($1 more).");
    if (pct !== null && amt !== null) fail("Use either a percent or an amount, not both.");
    const step = Number(a.round_to) > 0 ? Number(a.round_to) : 0.01;
    const change = (n) => { const v = pct !== null ? n * (1 + pct / 100) : n + amt; return Math.max(0, Math.round(Math.round(v / step) * step * 100) / 100); };
    const scope = String(a.scope || "all").toLowerCase();
    const only = [].concat(a.items || []).map((x) => String(x).toLowerCase()).filter(Boolean);
    const picked = (name) => !only.length || only.some((q) => name.toLowerCase().includes(q) || (q.length > 3 && q.includes(name.toLowerCase())));
    const money = (n) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);
    const done = [], skipped = [], details = [];
    let target = null;
    if (scope !== "shop") for (const s of site.sections.filter((x) => x.type === "menu")) {
      for (const it of s.items || []) {
        if (!picked(it.name)) continue;
        // Change the first number in the label and keep the rest ("from $120", "$40/wk"). Labels with no number ("MP", "Free") stay.
        const m = String(it.price).match(/\d+(?:\.\d{1,2})?/);
        if (!m) { if (it.price) skipped.push(it.name); continue; }
        const next = change(Number(m[0]));
        const shown = Number.isInteger(next) && !m[0].includes(".") ? String(next) : next.toFixed(2);
        const before = it.price;
        it.price = String(it.price).replace(m[0], shown);
        done.push(`${it.name} ${before} → ${it.price}`);
        details.push({ name: it.name, before: String(before), after: String(it.price) });
        target ??= s.id;
      }
    }
    if (scope !== "menu") for (const s of site.sections.filter((x) => x.type === "shop")) {
      for (const p of s.products || []) {
        if (!picked(p.name)) continue;
        const before = p.price;
        p.price = change(p.price);
        done.push(`${p.name} ${money(before)} → ${money(p.price)}`);
        details.push({ name: p.name, before: money(before), after: money(p.price) });
        target ??= s.id;
      }
    }
    if (!done.length) fail(only.length ? `No prices matched ${only.join(", ")}.` : "There are no prices to change yet. Add a menu or a product first.");
    const how = pct !== null ? `${pct >= 0 ? "up" : "down"} ${Math.abs(pct)}%` : `${amt >= 0 ? "up" : "down"} ${money(Math.abs(amt))}`;
    const list = done.length <= 4 ? done.join("; ") : `${done.slice(0, 3).join("; ")} and ${done.length - 3} more`;
    return { summary: `${done.length} price${done.length === 1 ? "" : "s"} ${how}: ${list}${skipped.length ? `. Left as is: ${skipped.join(", ")}` : ""}`, sectionId: target, details: { how, items: details } };
  },

  // "Add a Punjabi version": VoiceOS translates the texts from spoken_get_texts_to_translate and sends them here.
  add_language(site, a) {
    const code = langCode(a.code || a.language) || fail("Which language? Give its code too, like pa for Punjabi or fr for French.");
    if (code === "en") fail("English is the site's own language.");
    const list = Array.isArray(a.texts) ? a.texts : Object.entries(a.texts || {}).map(([key, text]) => ({ key, text }));
    const valid = new Set(textsToTranslate(site).map((x) => x.key));
    const tr = (site.translations ||= {})[code] ||= { name: a.language || code, label: a.label || a.language || code, texts: {} };
    if (a.label) tr.label = a.label;
    if (a.language && !/^[a-z]{2,3}(-[a-z]+)?$/i.test(a.language)) tr.name = a.language;
    let n = 0;
    for (const x of list) if (x && valid.has(x.key) && typeof x.text === "string" && x.text.trim()) { tr.texts[x.key] = x.text.trim(); n++; }
    if (!n) fail("No usable translations. Call spoken_get_texts_to_translate first and send back each key with its translated text.");
    const left = textsToTranslate(site, code).length;
    return { summary: `${tr.name} version: ${n} text${n === 1 ? "" : "s"} translated${left ? `, ${left} still in English` : ", the whole site"}. Visitors can switch languages at the top${isRtl(code) ? " (shown right-to-left)" : ""}.`, sectionId: site.sections[0]?.id ?? null };
  },

  remove_language(site, a) {
    const code = langCode(a.code || a.language);
    const tr = site.translations?.[code] || fail(`There's no ${a.language || a.code} version. Languages: ${Object.values(site.translations || {}).map((t) => t.name).join(", ") || "only English"}.`);
    delete site.translations[code];
    if (!Object.keys(site.translations).length) delete site.translations;
    return { summary: `Removed the ${tr.name} version`, sectionId: site.sections[0]?.id ?? null };
  },

  // "Describe the header photo as a fresh sourdough loaf on a wooden table" — what screen readers say for it.
  describe_photo(site, a) {
    const s = findSection(site, a.section || "header");
    const imgs = s.type === "gallery" ? s.images || [] : s.image ? [s.image] : [];
    if (!imgs.length) fail(`${LABEL[s.type]} has no photo to describe.`);
    const n = s.type === "gallery" ? Math.round(Number(a.photo_number) || 1) : 1;
    const id = imgs[n - 1] || fail(`The gallery has ${imgs.length} photo${imgs.length === 1 ? "" : "s"}.`);
    const text = String(a.description || "").trim().slice(0, 200) || fail("How should the photo be described? For example: a fresh sourdough loaf on a wooden table.");
    (site.altText ||= {})[id] = text;
    (site.altByOwner ||= {})[id] = true;
    return { summary: `${s.type === "gallery" ? `Gallery photo ${n}` : `The ${LABEL[s.type]} photo`} is now described as “${text}” for screen readers`, sectionId: s.id };
  },

  // Accessibility settings: a text-size / high-contrast button for visitors, and a bigger base text size.
  set_accessibility(site, a) {
    const x = { ...(site.accessibility || {}) };
    const changed = [];
    if (a.visitor_controls !== undefined && a.visitor_controls !== null) { x.toolbar = !!a.visitor_controls; changed.push(x.toolbar ? "visitors get a button for bigger text and high contrast" : "visitor accessibility button removed"); }
    if (a.text_size) {
      const t = String(a.text_size).toLowerCase();
      x.text = /x|extra|larg(er|est)|much|huge/.test(t) && !/^large$/.test(t) ? "larger" : /large|big/.test(t) ? "large" : "normal";
      changed.push(x.text === "normal" ? "normal text size" : `${x.text} text for everyone`);
    }
    if (!changed.length) fail("Say what to change: turn on the accessibility button for visitors, or make the text larger.");
    site.accessibility = x;
    return { summary: changed.join("; ").replace(/^./, (c) => c.toUpperCase()), sectionId: site.sections[0]?.id ?? null, themeChange: true };
  },

  set_theme(site, a) {
    const theme = resolveTheme(a.theme) || fail(`Themes: ${THEMES.join(", ")}.`);
    site.theme = theme;
    delete site.colors;
    return { summary: `Switched to the ${theme} theme`, sectionId: null, themeChange: true };
  },

  set_colors(site, a) {
    if (a.reset) { delete site.colors; return { summary: `Back to the ${site.theme} theme's own colours`, sectionId: null, themeChange: true }; }
    const c = { ...(site.colors || {}) };
    const changed = [];
    for (const [k, label] of [["accent", "accent"], ["background", "background"], ["text", "text"]]) {
      if (!a[k]) continue;
      const hex = toHex(a[k]) || fail(`I couldn't read “${a[k]}” as a colour. Use a hex code like #1F2A44.`);
      c[k] = hex; changed.push(`${label} ${hex}`);
    }
    if (!changed.length) fail("Give at least one colour: accent, background or text.");
    // Keep text readable: if only the background changed, pick light or dark text to match.
    if (a.background && !a.text) c.text = luminance(c.background) < 0.4 ? "#F5F5F7" : "#1A1A1F";
    if (a.background && !a.accent && !c.accent && a.theme_accent && contrast(a.theme_accent, c.background) < 1.8) c.accent = mix(a.theme_accent, luminance(c.background) < 0.4 ? "#FFFFFF" : "#000000", 0.55);
    // Keep buttons visible: if the accent is too close to the background, lighten or darken it.
    if (c.accent && c.background && contrast(c.accent, c.background) < 1.8) {
      c.accent = mix(c.accent, luminance(c.background) < 0.4 ? "#FFFFFF" : "#000000", 0.55);
      changed.push(`accent adjusted to ${c.accent} so buttons stand out`);
    }
    site.colors = c;
    return { summary: `New colours: ${changed.join(", ")}`, sectionId: null, themeChange: true };
  },

  set_scene(site, a) {
    const SCENE_WORDS = { road: ["road", "car", "cars", "traffic", "driv", "street", "taxi", "ride", "highway"], sky: ["sky", "plane", "airplane", "flying", "flight", "cloud", "jet", "travel"], coffee: ["coffee", "steam", "cup", "tea", "latte", "cafe"], petals: ["petal", "flower", "leaves", "leaf", "blossom", "sakura", "floral"], bubbles: ["bubble", "soap", "foam", "fizz"], waves: ["wave", "ocean", "sea", "water", "beach", "surf"], sparkles: ["sparkle", "star", "glitter", "magic", "shine", "twinkle"] };
    const w = String(a.scene || "").toLowerCase();
    const none = /\b(none|remove|off|stop|clear)\b|no scene/.test(w);
    const scene = none ? null : Object.keys(SCENE_WORDS).find((k) => k === w || SCENE_WORDS[k].some((x) => w.includes(x))) || fail("Scenes: road (cars), sky (planes), coffee (steam), petals, bubbles, waves, sparkles.");
    const where = /strip|section|below|above|between|own/.test(String(a.placement || "").toLowerCase()) ? "section" : "header";
    const hero = site.sections.find((x) => x.type === "hero");
    if (none) {
      const strip = site.sections.find((x) => x.type === "scene");
      if (where === "section" && strip) { site.sections = site.sections.filter((x) => x !== strip); return { summary: "Removed the animated scene", sectionId: null }; }
      if (hero?.scene) { delete hero.scene; return { summary: "Removed the animation from the header", sectionId: hero.id }; }
      if (strip) { site.sections = site.sections.filter((x) => x !== strip); return { summary: "Removed the animated scene", sectionId: null }; }
      fail("There's no animated scene to remove.");
    }
    const NAMES = { road: "cars driving", sky: "planes flying", coffee: "steaming coffee", petals: "falling petals", bubbles: "rising bubbles", waves: "rolling waves", sparkles: "twinkling sparkles" };
    if (where === "header") {
      if (!hero) fail("There's no header yet.");
      hero.scene = scene;
      return { summary: `Added ${NAMES[scene]} across the header`, sectionId: hero.id };
    }
    const sec = { id: newId("scene"), type: "scene", scene, heading: a.caption || "" };
    insertAt(site, sec, a.position || "");
    return { summary: `Added an animated scene: ${NAMES[scene]}`, sectionId: sec.id };
  },

  set_video(site, a) {
    const hero = site.sections.find((x) => x.type === "hero");
    const header = !/section|strip|below|own|player/.test(String(a.placement || "").toLowerCase());
    if (a.remove) {
      if (header && hero?.video) { delete hero.video; delete hero.poster; return { summary: "Removed the header video", sectionId: hero.id }; }
      const v = site.sections.find((x) => x.type === "video") || fail("There's no video to remove.");
      site.sections = site.sections.filter((x) => x !== v);
      return { summary: "Removed the video section", sectionId: null };
    }
    if (!a.video) fail("Which video? Upload one first.");
    if (header) {
      if (!hero) fail("There's no header yet.");
      hero.video = a.video; hero.poster = a.poster || null;
      return { summary: "Your video now plays behind the header", sectionId: hero.id };
    }
    let v = site.sections.find((x) => x.type === "video");
    const created = !v;
    if (!v) { v = { id: newId("video"), type: "video", heading: a.heading || "See us in action" }; insertAt(site, v, a.position || ""); }
    v.video = a.video; v.poster = a.poster || null;
    if (a.heading) v.heading = a.heading;
    return { summary: created ? "Added a video section with your video" : "Swapped the video", sectionId: v.id };
  },

  add_product(site, a) {
    if (!a.name) fail("What's the product called?");
    const price = parsePrice(a.price);
    if (price === null) fail(`What does ${a.name} cost?`);
    let shop = site.sections.find((x) => x.type === "shop");
    const created = !shop;
    if (!shop) { shop = { id: newId("shop"), type: "shop", heading: a.shop_heading || "Shop", subheading: "Order online, pick up in store or get it delivered.", products: [] }; insertAt(site, shop, ""); }
    const usedImgs = (shop.products || []).map((x) => x.image).filter(Boolean);
    const image = a.photo || (a.image_query !== "none"
      ? findPhotos(`${a.image_query || ""} ${a.name} ${a.description || ""}`, 1, usedImgs)[0] || findPhotos(`${a.image_query || ""} ${a.name} ${a.description || ""}`, 1)[0]
        || findPhotos(`${site.business.type} ${site.business.name}`, 1, usedImgs)[0] || findPhotos(site.business.type, 1)[0]
      : null) || null;
    const p = { id: `p${Date.now().toString(36)}${shop.products.length}`, name: String(a.name).slice(0, 60), price, description: String(a.description || "").slice(0, 240), image };
    (shop.products ||= []).push(p);
    return { summary: `${created ? "Opened your shop with" : "Added"} ${p.name} for $${price.toFixed(2)}`, sectionId: shop.id, productId: p.id };
  },

  edit_product(site, a) {
    const shop = site.sections.find((x) => x.type === "shop") || fail("There's no shop yet. Say “add a product” to start one.");
    const q = String(a.product || "").toLowerCase().trim().replace(/^(the|our|a|an|my)\s+/, "");
    const stem = q.replace(/(es|s)$/, "");
    const p = (shop.products || []).find((x) => x.id === a.product) || (shop.products || []).find((x) => x.name.toLowerCase().includes(q) || (q.length > 3 && q.includes(x.name.toLowerCase())) || (stem.length > 2 && x.name.toLowerCase().includes(stem)))
      || fail(`No product matching “${a.product}”. Products: ${shop.products.map((x) => x.name).join(", ") || "none"}.`);
    if (a.remove) { shop.products = shop.products.filter((x) => x !== p); return { summary: `Took ${p.name} out of the shop`, sectionId: shop.id }; }
    const changed = [];
    if (a.name) { p.name = String(a.name).slice(0, 60); changed.push("name"); }
    if (a.price !== undefined && a.price !== null && a.price !== "") { const v = parsePrice(a.price); if (v === null) fail("I couldn't read that price."); p.price = v; changed.push(`price $${v.toFixed(2)}`); }
    if (a.description) { p.description = String(a.description).slice(0, 240); changed.push("description"); }
    if (a.photo) { p.image = a.photo; changed.push("photo"); }
    else if (a.image_query) { const id = findPhotos(a.image_query, 1)[0]; if (id) { p.image = id; changed.push("photo"); } }
    if (!changed.length) fail("Tell me what to change: name, price, description or photo.");
    return { summary: `Updated ${p.name}: ${changed.join(", ")}`, sectionId: shop.id, productId: p.id };
  },

  forget_media(site, a) {
    const url = a.url; let n = 0;
    for (const s of site.sections) {
      if (s.image === url) { s.image = sectionDefaults(s.type, site).image || null; n++; }
      if (s.video === url) { delete s.video; delete s.poster; n++; }
      if (s.images?.includes(url)) { s.images = s.images.filter((x) => x !== url); n++; }
      for (const p of s.products || []) if (p.image === url) { p.image = null; n++; }
    }
    return { summary: `Removed ${a.name ? `“${a.name}”` : "that file"}${n ? " from your site" : ""}`, sectionId: null, themeChange: true };
  },

  set_text_style(site, a) {
    const whole = /^(all|site|page|everything|whole|the site|whole site|entire site|all text)$/.test(String(a.section || "").toLowerCase().trim());
    const target = whole ? site : findSection(site, a.section || "header");
    const parts = /body|paragraph|small|description/.test(String(a.target || "")) ? ["body"] : /all|both|every/.test(String(a.target || "")) ? ["heading", "body"] : ["heading"];
    if (a.reset) { delete target.textStyle; return { summary: `Reset the text style of ${whole ? "the whole site" : LABEL[target.type]}`, sectionId: whole ? null : target.id, themeChange: whole }; }
    const color = a.color ? (toHex(a.color) || fail(`I couldn't read “${a.color}” as a colour. Use a hex code like #2E7D32.`)) : null;
    const font = a.font ? String(a.font).replace(/[^A-Za-z0-9 ]/g, "").trim().slice(0, 40) : null;
    if (!color && !font) fail("Tell me a colour, a font, or both.");
    const ts = target.textStyle || (target.textStyle = {});
    for (const p of parts) { ts[p] = { ...(ts[p] || {}), ...(color ? { color } : {}), ...(font ? { font } : {}) }; }
    const what = [color && `colour ${color}`, font && `font ${font}`].filter(Boolean).join(" and ");
    return { summary: `${parts.length === 2 ? "All text" : parts[0] === "heading" ? "Headings" : "Body text"} in ${whole ? "the whole site" : LABEL[target.type]}: ${what}`, sectionId: whole ? null : target.id, themeChange: whole };
  },

  set_layout(site, a) {
    const s = findSection(site, a.section || "header");
    const al = String(a.align || "").toLowerCase(), va = String(a.vertical || "").toLowerCase(), sw = String(a.media_side || "").toLowerCase();
    const done = [];
    if (al) {
      const v = /right/.test(al) ? "right" : /cent|middle/.test(al) ? "center" : /left/.test(al) ? "left" : /reset|default|normal/.test(al) ? null : fail("Align left, centre or right.");
      if (v) s.align = v; else delete s.align;
      done.push(v ? `${v === "center" ? "centred" : `${v}-aligned`} text` : "default alignment");
    }
    if (va) {
      if (s.type !== "hero") fail("Only the header text can move up or down.");
      const v = /top|up|high/.test(va) ? "top" : /mid|cent/.test(va) ? "middle" : /bottom|down|low/.test(va) ? null : fail("Top, middle or bottom.");
      if (v) s.valign = v; else delete s.valign;
      done.push(`text at the ${v || "bottom"}`);
    }
    if (sw) {
      if (!["about", "map", "form"].includes(s.type)) fail("Only the About, Map and Contact form sections have a side to swap.");
      const left = /left|swap|switch|flip|other/.test(sw) && !/right/.test(sw);
      if (left) s.flip = true; else delete s.flip;
      done.push(`${s.type === "about" ? "photo" : s.type === "map" ? "map" : "form"} on the ${left ? "left" : "right"}`);
    }
    if (!done.length) fail("Say how: left, centre or right; top, middle or bottom; or which side the photo goes.");
    return { summary: `${LABEL[s.type]}: ${done.join(", ")}`, sectionId: s.id };
  },

  set_page(site, a) {
    const s = findSection(site, a.section);
    if (s.type === "hero" || s.type === "announcement") fail("The header and banner stay on the home page.");
    const want = String(a.page || "").trim();
    if (!want || /^(home|main|front|first|landing|back)( page)?$/i.test(want)) {
      if (!s.page) fail(`${LABEL[s.type]} is already on the home page.`);
      delete s.page;
      return { summary: `Moved ${LABEL[s.type]} back to the home page`, sectionId: s.id };
    }
    const slug = slugify(/^(own|new|separate|its own|a separate|a new)( page)?$/i.test(want) ? (s.heading && s.heading.length <= 18 ? s.heading : LABEL[s.type]) : want).slice(0, 30);
    s.page = rememberPage(site, /^(own|new|separate|its own|a separate|a new)( page)?$/i.test(want) ? (s.heading && s.heading.length <= 18 ? s.heading : LABEL[s.type]) : want);
    return { summary: `${LABEL[s.type]} is now on its own page: ${pageName(site, s.page)}`, sectionId: s.id };
  },

  add_page(site, a) {
    const name = String(a.name || "").trim() || fail("What should the page be called?");
    const slug = pageSlug(name);
    if ((site.pages || []).some((p) => p.slug === slug) || site.sections.some((s) => s.page === slug)) fail(`There's already a page called ${name}.`);
    rememberPage(site, name);
    let note = "";
    if (a.link_button) { const hero = site.sections.find((s) => s.type === "hero"); if (hero) { hero.buttonLink = `page:${slug}`; if (a.button_label) hero.button = String(a.button_label).slice(0, 40); note = ` and pointed the ${hero.button ? `“${hero.button}”` : "main"} button at it`; } }
    return { summary: `Added a blank page: ${name}${note}`, sectionId: null, page: slug };
  },

  remove_page(site, a) {
    const want = pageSlug(String(a.page || ""));
    const p = (site.pages || []).find((x) => x.slug === want || x.label.toLowerCase() === String(a.page || "").toLowerCase().trim()) || (site.sections.some((s) => s.page === want) ? { slug: want, label: want } : null)
      || fail(`No page called “${a.page}”. Pages: ${[...(site.pages || []).map((x) => x.label)].join(", ") || "none"}.`);
    let moved = 0;
    for (const s of site.sections) if (s.page === p.slug) { delete s.page; moved++; }
    site.pages = (site.pages || []).filter((x) => x.slug !== p.slug);
    for (const s of site.sections) if (s.buttonLink === `page:${p.slug}`) delete s.buttonLink;
    return { summary: `Removed the ${p.label} page${moved ? ` and moved ${moved} section${moved > 1 ? "s" : ""} back to the home page` : ""}`, sectionId: null, page: "" };
  },

  set_menu_order(site, a) {
    const current = menuItems(site).filter((m) => m.page !== "" || sitePages(site).length).map((m) => m.label);
    if (current.length < 2) fail("The menu needs at least two entries to reorder.");
    const find = (name) => current.find((l) => menuKey(l) === menuKey(name)) || current.find((l) => menuKey(l).includes(menuKey(name)) || menuKey(name).includes(menuKey(l)))
      || fail(`“${name}” isn't in the menu. Menu: ${current.join(", ")}.`);
    let next;
    if (Array.isArray(a.order) && a.order.length) {
      next = [...new Set(a.order.map(find))];
      // entries the owner didn't name keep their place: right after the entry they followed before
      current.forEach((l, i) => {
        if (next.includes(l)) return;
        const before = current.slice(0, i).reverse().find((x) => next.includes(x));
        next.splice(before ? next.indexOf(before) + 1 : 0, 0, l);
      });
    } else {
      const item = find(a.item || fail("Which menu entry?"));
      const p = String(a.position || "").toLowerCase();
      const rest = current.filter((l) => l !== item);
      let i;
      if (/first|left|start|beginning|front/.test(p)) i = 0;
      else if (/last|right|end|back/.test(p)) i = rest.length;
      else if (/^(before|left of)\s+/.test(p)) i = rest.indexOf(find(p.replace(/^(before|left of)\s+/, "")));
      else if (/^(after|right of)\s+/.test(p)) i = rest.indexOf(find(p.replace(/^(after|right of)\s+/, ""))) + 1;
      else if (/^\d+$/.test(p)) i = Math.max(0, Math.min(rest.length, Number(p) - 1));
      else fail("Say first, last, before <entry> or after <entry>.");
      rest.splice(i, 0, item);
      next = rest;
    }
    site.navOrder = next;
    return { summary: `Menu order: ${next.join(" · ")}`, sectionId: site.sections.find((s) => s.type === "hero")?.id ?? null };
  },

  set_size(site, a) {
    const w = String(a.size || "").toLowerCase();
    const whole = /^(all|site|page|everything|whole|the site|the page|whole site|entire site)$/.test(String(a.section || "").toLowerCase().trim());
    const target = whole ? site : findSection(site, a.section || "that");
    const cur = Number(target.scale) || 1;
    let k;
    if (/reset|normal|default|original/.test(w)) k = 1;
    else if (/(\d+)\s*%/.test(w)) k = Number(w.match(/(\d+)\s*%/)[1]) / 100;
    else {
      const step = /much|lot|way|significantly|double/.test(w) ? 0.3 : /little|bit|slightly|tad/.test(w) ? 0.1 : 0.15;
      if (/small|shrink|less|compact|tight|down|out|tiny|reduce/.test(w)) k = cur - step;
      else if (/big|large|grow|more|zoom|up|in|huge|bold|spacious|tall/.test(w)) k = cur + step;
      else fail("Say bigger, smaller, a little bigger, much smaller, or reset.");
    }
    k = Math.round(Math.min(1.6, Math.max(0.6, k)) * 100) / 100;
    if (k === 1) delete target.scale; else target.scale = k;
    const name = whole ? "the whole site" : LABEL[target.type];
    return { summary: `${k === 1 ? "Reset" : k > cur ? "Enlarged" : "Shrank"} ${name}${k === 1 ? " to normal size" : ` to ${Math.round(k * 100)}%`}`, sectionId: whole ? null : target.id, themeChange: whole };
  },

  set_animation(site, a) {
    const st = String(a.style || "").toLowerCase();
    const style = /none|off|no |stop|remove|still|static/.test(st) ? "none" : /subtle|gentle|light|calm|soft|tone/.test(st) ? "subtle" : /live|alive|lively|bold|more|lots|dynamic|fun|max/.test(st) ? "lively" : ["none", "subtle", "lively"].includes(st) ? st : fail("Animation styles: none, subtle, or lively.");
    site.animation = style;
    const what = { none: "Animations off", subtle: "Subtle animations: sections fade in as you scroll, gentle hover effects", lively: "Lively animations: sections glide in, the header photo slowly zooms, the banner scrolls" }[style];
    return { summary: what, sectionId: site.sections[0]?.id ?? null };
  },

  move_section(site, a) {
    const s = findSection(site, a.section);
    const secs = site.sections;
    const from = secs.indexOf(s);
    const p = String(a.position || "").toLowerCase();
    secs.splice(from, 1);
    if (p === "up") secs.splice(Math.max(0, from - 1), 0, s);
    else if (p === "down") secs.splice(Math.min(secs.length, from + 1), 0, s);
    else if (p === "top" || p === "first") { const h = secs.findIndex((x) => x.type === "hero"); secs.splice(s.type === "hero" || s.type === "announcement" || h < 0 ? 0 : h + 1, 0, s); }
    else if (p === "bottom" || p === "last" || p === "end") secs.push(s);
    else if (/^(after|below|under) /.test(p)) { const t = findSection(site, p.replace(/^\w+ /, "")); secs.splice(secs.indexOf(t) + 1, 0, s); }
    else if (/^(before|above) /.test(p)) { const t = findSection(site, p.replace(/^\w+ /, "")); secs.splice(secs.indexOf(t), 0, s); }
    else { secs.splice(from, 0, s); fail("Say up, down, top, bottom, or after/before another section."); }
    return { summary: `Moved ${LABEL[s.type]} ${p}`, sectionId: s.id };
  },

  set_image(site, a) {
    const want = resolveType(a.section || "hero") || "hero";
    let s, created = false;
    try { s = findSection(site, a.section || "hero"); }
    catch (e) {
      if (!(a.photo && ["gallery", "about"].includes(want))) throw e;
      s = { id: newId(want), type: want, ...sectionDefaults(want, site) };
      if (want === "gallery") s.images = [];
      insertAt(site, s, "");
      created = true;
    }
    const used = site.sections.flatMap((x) => [x.image, ...(x.images || [])]).filter(Boolean);
    if (a.photo) { // one of the owner's own uploaded photos
      if (s.type === "gallery") { s.images = [a.photo, ...(s.images || []).filter((x) => x !== a.photo)].slice(0, 6); return { summary: created ? "Added a Gallery with your photo" : "Added your photo to the Gallery", sectionId: s.id }; }
      if (!["hero", "about"].includes(s.type)) fail("Photos can go in the header, the About section or a gallery.");
      s.image = a.photo;
      return { summary: created ? `Added an About section with your photo` : a.stock ? `New photo on ${LABEL[s.type]}` : `Your photo is now on ${LABEL[s.type]}`, sectionId: s.id };
    }
    if (s.type === "gallery") {
      const ids = findPhotos(a.query, 6);
      if (!ids.length) fail(`No photos match “${a.query}”. Try words like bakery, coffee, flowers, pizza, salon, gym, yoga, office.`);
      s.images = ids;
      return { summary: `Gallery now shows ${a.query} photos`, sectionId: s.id };
    }
    if (!("image" in s) && !["hero", "about"].includes(s.type)) fail("Only the Header, About and Gallery sections have photos.");
    const ids = findPhotos(a.query, 3, used);
    const pick = ids[0] || findPhotos(a.query, 1)[0] || fail(`No photos match “${a.query}”. Try words like bakery, coffee, flowers, pizza, salon, gym, yoga, office.`);
    s.image = pick;
    return { summary: `New ${a.query} photo on ${LABEL[s.type]}`, sectionId: s.id };
  },

  update_business(site, a) {
    const b = site.business;
    const changed = [];
    for (const f of ["name", "tagline", "phone", "email", "address", "city"]) if (a[f]) { b[f] = a[f]; changed.push(f); }
    if (!changed.length) fail("Tell me what to update: name, tagline, phone, email, address or city.");
    if (a.name) { const hero = site.sections.find((s) => s.type === "hero"); if (hero) hero.heading = a.name; }
    if (a.tagline) { const hero = site.sections.find((s) => s.type === "hero"); if (hero) hero.subheading = a.tagline; }
    const want = a.address || a.city ? ["map"] : a.phone ? ["call", "contact"] : a.email ? ["contact", "form"] : ["hero"];
    let target = site.sections.find((s) => want.includes(s.type));
    let added = "";
    if (!target && a.phone) { target = { id: newId("call"), type: "call", ...sectionDefaults("call", site) }; insertAt(site, target, ""); added = " and added a click-to-call button"; }
    if (!target && a.email) { target = { id: newId("contact"), type: "contact", ...sectionDefaults("contact", site) }; insertAt(site, target, ""); added = " and added a contact section"; }
    if (added) return { summary: `Updated business ${changed.join(", ")}${added}`, sectionId: target.id };
    return { summary: `Updated business ${changed.join(", ")}`, sectionId: target?.id || null };
  },

  set_hours(site, a) {
    const days = parseDays(a.days);
    if (!days.length) fail("Which days? Say Monday to Sunday, weekdays, weekends or every day.");
    const val = /clos/i.test(a.hours || "") ? "Closed" : String(a.hours || "").trim() || fail("What hours? For example 9am – 5pm, or closed.");
    for (const d of days) site.business.hours[d] = val;
    let target = site.sections.find((s) => s.type === "hours");
    if (!target) { target = { id: newId("hours"), type: "hours", ...sectionDefaults("hours", site) }; insertAt(site, target, ""); }
    return { summary: `${days.length === 7 ? "Every day" : days.map((d) => DAY_NAMES[d]).join(", ")}: ${val}`, sectionId: target?.id || null };
  },
};

const NAMED = { navy: "#1F2A44", "navy blue": "#1F2A44", "midnight blue": "#191970", black: "#111111", white: "#FFFFFF", cream: "#FBF5E9", ivory: "#FFFFF0", beige: "#E8DCC4", sand: "#D8C3A5", tan: "#C9A97A", brown: "#6B4226", chocolate: "#5A3825", coffee: "#6F4E37", gold: "#C9A227", mustard: "#D4A017", yellow: "#F5C518", orange: "#F08A24", "burnt orange": "#CC5500", terracotta: "#C2410C", coral: "#FF6F61", red: "#C62828", burgundy: "#800020", maroon: "#7A1F2B", wine: "#722F37", pink: "#E8459A", "hot pink": "#FF3E9A", blush: "#F4C2C2", "dusty pink": "#D8A7B1", lavender: "#B8A9E3", purple: "#6B3FA0", plum: "#5E2750", violet: "#7F5AF0", blue: "#1E5EFF", "sky blue": "#87CEEB", "baby blue": "#A7C7E7", teal: "#0F766E", turquoise: "#1ABC9C", mint: "#98E2C6", green: "#2E7D32", "forest green": "#1F4D2B", sage: "#9CAF88", olive: "#6B7B3A", "emerald": "#047857", grey: "#6B7280", gray: "#6B7280", charcoal: "#2B2B2E", slate: "#475569", silver: "#C0C0C0" };
export function toHex(v) {
  const s = String(v || "").trim().toLowerCase();
  if (/^#?[0-9a-f]{6}$/.test(s)) return ("#" + s.replace("#", "")).toUpperCase();
  if (/^#?[0-9a-f]{3}$/.test(s)) return ("#" + s.replace("#", "").split("").map((c) => c + c).join("")).toUpperCase();
  return NAMED[s] || NAMED[s.replace(/^(dark|deep|light|pale) /, "")] || null;
}
export function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function mix(a, b, t) {
  const ch = (h, i) => parseInt(h.slice(i, i + 2), 16);
  return "#" + [1, 3, 5].map((i) => Math.round(ch(a, i) * (1 - t) + ch(b, i) * t).toString(16).padStart(2, "0")).join("").toUpperCase();
}

// Banner end dates. A plain date (2026-11-30) means "through the end of that day"; a full date-time ends then.
export function parseUntil(v) {
  const s = String(v || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const t = Date.parse(s);
  if (isNaN(t)) fail(`I couldn't read “${v}” as a date. Use a date like 2026-11-30.`);
  if (t < Date.now()) fail("That date has already passed.");
  return new Date(t).toISOString();
}
export function untilLabel(until) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(until)) return new Date(`${until}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric" });
  return new Date(until).toLocaleString("en-CA", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

const LANGS = { punjabi: "pa", french: "fr", spanish: "es", hindi: "hi", urdu: "ur", arabic: "ar", chinese: "zh", mandarin: "zh", cantonese: "yue", tagalog: "tl", filipino: "tl", portuguese: "pt", italian: "it", german: "de", korean: "ko", japanese: "ja", vietnamese: "vi", tamil: "ta", gujarati: "gu", bengali: "bn", persian: "fa", farsi: "fa", polish: "pl", russian: "ru", ukrainian: "uk", greek: "el", turkish: "tr", somali: "so", hebrew: "he", english: "en" };
function langCode(v) {
  const s = String(v || "").trim().toLowerCase();
  if (/^[a-z]{2,3}(-[a-z0-9]+)?$/.test(s)) return s;
  return LANGS[s] || LANGS[s.split(/\s+/)[0]] || null;
}

// Pages have a slug (for links) and the name as the owner said it ("Let's Talk").
export const pageSlug = (name) => slugify(String(name).replace(/['’]/g, "")).slice(0, 30);
function rememberPage(site, name) {
  const slug = pageSlug(name);
  site.pages = site.pages || [];
  if (!site.pages.some((p) => p.slug === slug)) site.pages.push({ slug, label: String(name).trim().slice(0, 40) });
  return slug;
}
const pageName = (site, slug) => (site.pages || []).find((p) => p.slug === slug)?.label || slug;

export function parsePrice(v) {
  if (typeof v === "number") return isFinite(v) && v >= 0 && v < 1e6 ? Math.round(v * 100) / 100 : null;
  if (/^\s*-/.test(String(v ?? ""))) return null;
  const m = String(v ?? "").replace(/,/g, "").match(/(\d+(?:\.\d{1,2})?)/);
  if (!m) return null;
  let n = Number(m[1]);
  if (/cent/i.test(String(v)) && !/dollar|\$/.test(String(v))) n = n / 100;
  return Math.round(n * 100) / 100;
}

function normItems(type, items) {
  return items.map((i) => (typeof i === "string" ? (type === "testimonials" ? { quote: i, author: "A happy customer" } : { name: i, description: "", price: "" }) : i))
    .map((i) => type === "testimonials"
      ? { quote: String(i.quote || i.description || i.name || ""), author: String(i.author || "A happy customer") }
      : { name: String(i.name || ""), description: String(i.description || ""), price: String(i.price ?? "") });
}

// Apply one operation. Returns { site, change } or throws OpError with a speakable message.
export function applyOp(current, op, args = {}) {
  const fn = OPS[op];
  if (!fn) fail(`Unknown operation ${op}.`);
  if (op !== "create_site" && !current) fail("There's no site yet. Say what your business is and I'll build one.");
  const site = op === "create_site" ? null : clone(current);
  const r = fn(site, args);
  const next = r.site || site;
  next.lastChange = { summary: r.summary, sectionId: r.sectionId ?? null, productId: r.productId ?? null, ...(r.page !== undefined ? { page: r.page } : {}), op, at: new Date().toISOString(), themeChange: !!r.themeChange, ...(r.details ? { details: r.details } : {}) };
  next.version = (current?.version || 0) + 1;
  if (op === "create_site") next.published = null;
  else next.published = current.published;
  return { site: next, change: next.lastChange };
}

export function describeSite(site) {
  if (!site) return { exists: false, message: "No site yet." };
  return {
    exists: true,
    business: site.business,
    theme: site.theme,
    colors: site.colors || null,
    animation: site.animation || "none",
    published: site.published ? site.published.url : null,
    languages: ["English", ...Object.values(site.translations || {}).map((t) => t.name)],
    sections: site.sections.map((s, i) => {
      const o = { position: i + 1, type: s.type, label: LABEL[s.type], page: s.page ? pageName(site, s.page) : "home" };
      for (const f of ["heading", "subheading", "body", "text", "button", "scene"]) if (s[f]) o[f] = String(s[f]).slice(0, 500);
      if (s.items) o.items = s.items.map((x) => (x.quote ? { quote: x.quote, author: x.author } : { name: x.name, price: x.price, description: x.description }));
      if (s.type === "announcement" && s.until) { o.shows_until = untilLabel(s.until); o.expired = bannerExpired(s); }
      if (s.products) o.products = s.products.map((p) => ({ name: p.name, price: `$${p.price.toFixed(2)}`, description: p.description }));
      return o;
    }),
  };
}

export { OpError, slugify, PHOTOS };
