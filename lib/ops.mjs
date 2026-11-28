// Every change to a site goes through one of these operations. Each takes the current site
// and the tool arguments, changes a copy, and says in plain words what it did.
import { starterSite, sectionDefaults, newId, slugify } from "./templates.mjs";
import { findPhotos, PHOTOS } from "./photos.mjs";

export const SECTION_TYPES = ["hero", "announcement", "about", "menu", "gallery", "testimonials", "hours", "contact"];
export const THEMES = ["warm", "fresh", "bold", "elegant", "playful", "minimal", "ocean"];
export const LABEL = { hero: "Header", announcement: "Banner", about: "About", menu: "Menu", gallery: "Gallery", testimonials: "Reviews", hours: "Hours & location", contact: "Contact" };

const TYPE_WORDS = {
  hero: ["hero", "header", "top", "banner image", "headline", "title", "intro", "cover", "main"],
  announcement: ["announcement", "banner", "notice", "promo", "promotion", "alert", "sale"],
  about: ["about", "story", "who we are", "mission", "bio"],
  menu: ["menu", "services", "service", "pricing", "prices", "price", "products", "product", "offer", "classes", "memberships", "packages", "list"],
  gallery: ["gallery", "photos", "pictures", "images", "portfolio"],
  testimonials: ["testimonials", "reviews", "review", "quotes", "feedback"],
  hours: ["hours", "location", "address", "map", "opening", "find us", "directions"],
  contact: ["contact", "footer", "get in touch", "email", "phone", "booking", "reach"],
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
  for (const [type, words] of Object.entries(TYPE_WORDS)) if (words.some((x) => w.includes(x))) return type;
  return null;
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
    else { const k = DAY_KEYS.find((k) => w.startsWith(k) || w.startsWith(DAY_NAMES[k].toLowerCase().slice(0, 3))); if (k) out.add(k); }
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
    const s = { id: newId(type), type, ...sectionDefaults(type, site) };
    if (a.heading) s.heading = a.heading;
    if (a.subheading !== undefined) s.subheading = a.subheading;
    if (a.body) type === "announcement" ? (s.text = a.body) : (s.body = a.body);
    if (a.text) s.text = a.text;
    if (Array.isArray(a.items) && a.items.length) s.items = normItems(type, a.items);
    if (a.image_query && "image" in s) s.image = findPhotos(a.image_query, 1)[0] || s.image;
    insertAt(site, s, a.position);
    return { summary: `Added ${label(s)}`, sectionId: s.id };
  },

  remove_section(site, a) {
    const s = findSection(site, a.section);
    site.sections = site.sections.filter((x) => x !== s);
    return { summary: `Removed ${label(s)}`, sectionId: null };
  },

  edit_section(site, a) {
    const s = findSection(site, a.section);
    const changed = [];
    for (const f of ["heading", "subheading", "body", "button", "text"]) {
      if (a[f] === undefined || a[f] === null) continue;
      if (f === "body" && s.type === "announcement") { s.text = a[f]; changed.push("text"); continue; }
      s[f] = a[f];
      changed.push(f);
    }
    if (!changed.length) fail("Tell me what to change: the heading, subheading, body text or button.");
    if (s.type === "hero" && a.heading && site.business && a.update_business_name) site.business.name = a.heading;
    return { summary: `Updated the ${changed.join(" and ")} of ${LABEL[s.type]}`, sectionId: s.id };
  },

  set_items(site, a) {
    const s = findSection(site, a.section || "menu");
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
    const q = String(a.item || "").toLowerCase();
    const it = items.find((i) => (i.name || i.author || "").toLowerCase().includes(q)) || fail(`No item matching “${a.item}”. Items: ${items.map((i) => i.name || i.author).join(", ")}.`);
    if (a.remove) { s.items = items.filter((i) => i !== it); return { summary: `Removed ${it.name || "that review"}`, sectionId: s.id }; }
    for (const f of ["name", "description", "price", "quote", "author"]) if (a[f] !== undefined) it[f] = a[f];
    return { summary: `Updated ${it.name || it.author}${a.price ? ` — now ${a.price}` : ""}`, sectionId: s.id };
  },

  set_theme(site, a) {
    const theme = resolveTheme(a.theme) || fail(`Themes: ${THEMES.join(", ")}.`);
    site.theme = theme;
    return { summary: `Switched to the ${theme} theme`, sectionId: null, themeChange: true };
  },

  move_section(site, a) {
    const s = findSection(site, a.section);
    const secs = site.sections;
    const from = secs.indexOf(s);
    const p = String(a.position || "").toLowerCase();
    secs.splice(from, 1);
    if (p === "up") secs.splice(Math.max(0, from - 1), 0, s);
    else if (p === "down") secs.splice(Math.min(secs.length, from + 1), 0, s);
    else if (p === "top" || p === "first") secs.splice(s.type === "hero" || secs[0]?.type !== "hero" ? 0 : 1, 0, s);
    else if (p === "bottom" || p === "last" || p === "end") secs.push(s);
    else if (/^(after|below|under) /.test(p)) { const t = findSection(site, p.replace(/^\w+ /, "")); secs.splice(secs.indexOf(t) + 1, 0, s); }
    else if (/^(before|above) /.test(p)) { const t = findSection(site, p.replace(/^\w+ /, "")); secs.splice(secs.indexOf(t), 0, s); }
    else { secs.splice(from, 0, s); fail("Say up, down, top, bottom, or after/before another section."); }
    return { summary: `Moved ${LABEL[s.type]} ${p}`, sectionId: s.id };
  },

  set_image(site, a) {
    const s = findSection(site, a.section || "hero");
    const used = site.sections.flatMap((x) => [x.image, ...(x.images || [])]).filter(Boolean);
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
    const target = site.sections.find((s) => s.type === (a.address || a.city ? "hours" : a.phone || a.email ? "contact" : "hero"));
    return { summary: `Updated business ${changed.join(", ")}`, sectionId: target?.id || null };
  },

  set_hours(site, a) {
    const days = parseDays(a.days);
    if (!days.length) fail("Which days? Say Monday to Sunday, weekdays, weekends or every day.");
    const val = /clos/i.test(a.hours || "") ? "Closed" : String(a.hours || "").trim() || fail("What hours? For example 9am – 5pm, or closed.");
    for (const d of days) site.business.hours[d] = val;
    const target = site.sections.find((s) => s.type === "hours");
    return { summary: `${days.length === 7 ? "Every day" : days.map((d) => DAY_NAMES[d]).join(", ")}: ${val}`, sectionId: target?.id || null };
  },
};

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
  next.lastChange = { summary: r.summary, sectionId: r.sectionId ?? null, op, at: new Date().toISOString(), themeChange: !!r.themeChange };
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
    published: site.published ? site.published.url : null,
    sections: site.sections.map((s, i) => ({ position: i + 1, type: s.type, label: LABEL[s.type], heading: s.heading, ...(s.items ? { items: s.items.map((x) => x.name || x.author) } : {}) })),
  };
}

export { OpError, slugify, PHOTOS };
