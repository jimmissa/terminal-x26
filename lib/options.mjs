// Try options: show the owner several versions side by side (themes, colours, headlines, header photos),
// then apply the one they pick. Previews are full copies of the site with one change applied; nothing
// changes on the real site until they choose. Kept in data/options.json, outside undo history.
import fs from "node:fs";
import path from "node:path";
import { DATA, loadSite, commit } from "./store.mjs";
import { applyOp, OpError, resolveTheme, THEMES } from "./ops.mjs";
import { findPhotos } from "./photos.mjs";
import { THEMES as THEME_STYLES } from "../public/render.mjs";

const FILE = path.join(DATA, "options.json");
const fail = (m) => { throw new OpError(m); };
const KIND_LABEL = { theme: "theme", colors: "colour", headline: "headline", photo: "header photo" };
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh"];

export const loadOptions = () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return null; } };
export const closeOptions = () => fs.rmSync(FILE, { force: true });
// What the editor needs: number, label and the preview site for each option.
export const publicOptions = () => { const o = loadOptions(); return o && { kind: o.kind, title: o.title, items: o.items.map(({ n, label, site }) => ({ n, label, site })) }; };

function resolveKind(k) {
  const w = String(k || "").toLowerCase();
  if (/colou?r|palette|accent/.test(w)) return "colors";
  if (/head ?line|title|tagline|heading|wording|copy|slogan/.test(w)) return "headline";
  if (/photo|image|picture|background/.test(w)) return "photo";
  if (/theme|look|style|font|vibe|design/.test(w)) return "theme";
  return fail("I can show options for themes, colours, the headline, or the header photo.");
}

function candidates(site, kind, a) {
  const opts = Array.isArray(a.options) ? a.options : [];
  if (kind === "theme") {
    const names = opts.length ? [...new Set(opts.map((o) => resolveTheme(typeof o === "string" ? o : o.theme || o.label)).filter(Boolean))] : THEMES;
    return names.map((theme) => ({ label: `${THEME_STYLES[theme].label}${theme === site.theme && !site.colors ? " (current)" : ""}`, op: "set_theme", args: { theme } }));
  }
  if (kind === "colors") {
    if (opts.length < 2) fail("Give two to four colour combinations to compare, each with an accent and maybe a background.");
    const themeAccent = THEME_STYLES[site.theme]?.accent;
    return opts.map((o) => ({ label: o.label || [o.accent, o.background && `on ${o.background}`].filter(Boolean).join(" "), op: "set_colors", args: { accent: o.accent, background: o.background, text: o.text, theme_accent: themeAccent } }));
  }
  if (kind === "headline") {
    const hs = opts.map((o) => (typeof o === "string" ? { heading: o } : o)).filter((o) => o.heading || o.subheading);
    if (hs.length < 2) fail("Write two to four headlines to compare.");
    return hs.map((o) => ({ label: o.heading || o.subheading, op: "edit_section", args: { section: "hero", heading: o.heading, subheading: o.subheading } }));
  }
  // photo: one photo per query given, or several for a single subject
  const hero = site.sections.find((s) => s.type === "hero") || fail("There's no header to put a photo in.");
  const used = [hero.image];
  const picks = [];
  const queries = opts.map((o) => (typeof o === "string" ? o : o.query || o.label)).filter(Boolean);
  if (queries.length) for (const q of queries) { const id = findPhotos(q, 1, used)[0]; if (id) { used.push(id); picks.push({ id, label: q }); } }
  else {
    const want = Math.min(Number(a.count) || 3, 4);
    let ids = findPhotos(a.query || site.business.type, want, used);
    // Few photos of that exact subject: fill up with ones that suit the business.
    if (ids.length < want) ids = [...ids, ...findPhotos(`${a.query || ""} ${site.business.type}`, want, [...used, ...ids])].slice(0, want);
    ids.forEach((id, i) => picks.push({ id, label: `${a.query || "Photo"} ${i + 1}` }));
  }
  if (picks.length < 2) fail(`I don't have enough photos of “${queries.join(", ") || a.query}”. Try words like bakery, coffee, flowers, salon, gym, office.`);
  return picks.map((p) => ({ label: p.label, op: "set_image", args: { section: "hero", photo: p.id, stock: true } }));
}

export function showOptions(a = {}) {
  const site = loadSite() || fail("There's no site yet. Say what your business is first.");
  const kind = resolveKind(a.kind);
  const max = kind === "theme" ? 7 : 4;
  const items = [];
  for (const c of candidates(site, kind, a).slice(0, max)) {
    try { items.push({ n: items.length + 1, ...c, site: applyOp(site, c.op, c.args).site }); }
    catch (e) { if (!(e instanceof OpError)) throw e; } // skip an option that can't be applied (e.g. an unreadable colour)
  }
  if (items.length < 2) fail("I couldn't make at least two options from that. Try different choices.");
  const title = `${items.length} ${KIND_LABEL[kind]} options`;
  fs.writeFileSync(FILE, JSON.stringify({ kind, title, at: new Date().toISOString(), version: site.version, items }));
  return { summary: `Showing ${title}: ${items.map((i) => `${i.n}. ${i.label}`).join(", ")}. Say “the first one”, “number 2”, or “keep what I have”.`, items };
}

export function chooseOption(choice) {
  const o = loadOptions() || fail("There are no options on screen. Say “show me some themes” first.");
  const c = String(choice ?? "").toLowerCase().trim();
  if (!c || /\b(none|neither|cancel|close|never ?mind|keep|current|original|nothing|no thanks)\b/.test(c)) { closeOptions(); return { summary: "Kept the site as it was" }; }
  const num = c.match(/\d+/)?.[0];
  const ord = ORDINALS.findIndex((w) => c.includes(w));
  const pick = (num && o.items.find((i) => i.n === Number(num)))
    || (ord >= 0 && o.items[ord])
    || (/\blast\b/.test(c) && o.items[o.items.length - 1])
    || o.items.find((i) => i.label.toLowerCase().split(/[^a-z0-9#]+/).some((w) => w.length > 2 && c.includes(w)))
    || fail(`Which one? Say a number from 1 to ${o.items.length}, or “keep what I have”.`);
  // If the site changed since the options were made, the pick is applied to the current site, not the old preview.
  const { site, change } = commit(pick.op, pick.args);
  closeOptions();
  return { site, change, summary: `Picked option ${pick.n} (${pick.label}): ${change.summary}` };
}
