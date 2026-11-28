// The site lives in data/site.json. Every change keeps the previous version in data/history.json for undo.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import os from "node:os";
import { applyOp, OpError, slugify } from "./ops.mjs";
import { PHOTOS } from "./photos.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// SPOKEN_DATA lets tests run against their own copy without touching the live site.
export const DATA = process.env.SPOKEN_DATA || path.join(ROOT, "data");
const SITE = path.join(DATA, "site.json");
const HISTORY = path.join(DATA, "history.json");
const HISTORY_MAX = 200; // past versions kept for undo and "go back to how it looked this morning"
const PUBLISHED = path.join(DATA, "published");
export const UPLOADS = path.join(DATA, "uploads");
const UPLOAD_INDEX = path.join(DATA, "uploads.json");
fs.mkdirSync(PUBLISHED, { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });

const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fallback; } };
const writeJson = (f, v) => { const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(v, null, 1)); fs.renameSync(tmp, f); };

export const loadSite = () => readJson(SITE, null);

// The owner's own photos. Kept across "start over".
export const listUploads = () => readJson(UPLOAD_INDEX, []);
const IMAGE_EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
const VIDEO_EXT = ["mp4", "webm", "m4v", "mov"];
const isVideoName = (f, mime = "") => VIDEO_EXT.includes(path.extname(f).slice(1).toLowerCase()) || /^video\//.test(mime);

// Videos: .mov (iPhone) is converted to MP4 with ffmpeg so every browser can play it; a poster frame is saved too.
function saveVideo(buffer, filename, mime) {
  let ext = path.extname(filename).slice(1).toLowerCase() || (mime.includes("webm") ? "webm" : "mp4");
  if (!VIDEO_EXT.includes(ext)) throw new OpError("Use an MP4 video (MOV from an iPhone works too).");
  const id = `v${Date.now().toString(36)}`;
  let out = path.join(UPLOADS, `${id}.${ext === "m4v" ? "mp4" : ext}`);
  if (ext === "mov") {
    const tmp = path.join(os.tmpdir(), `spoken-${id}.mov`);
    fs.writeFileSync(tmp, buffer);
    out = path.join(UPLOADS, `${id}.mp4`);
    try { execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", tmp, "-vf", "scale=-2:'min(1080,ih)'", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out], { stdio: "ignore", timeout: 180000 }); }
    catch { throw new OpError("Couldn't convert that video. Try exporting it as MP4."); }
    finally { fs.rmSync(tmp, { force: true }); }
  } else fs.writeFileSync(out, buffer);
  const poster = path.join(UPLOADS, `${id}.jpg`);
  try { execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "1", "-i", out, "-frames:v", "1", "-vf", "scale=-2:'min(1080,ih)'", poster], { stdio: "ignore", timeout: 30000 }); } catch { /* poster is optional */ }
  const name = path.basename(filename, path.extname(filename)).replace(/[_-]+/g, " ").trim() || "video";
  const entry = { id, kind: "video", url: `/uploads/${path.basename(out)}`, poster: fs.existsSync(poster) ? `/uploads/${id}.jpg` : null, name, at: new Date().toISOString() };
  const all = listUploads(); all.push(entry); writeJson(UPLOAD_INDEX, all);
  return entry;
}

export function saveUpload(buffer, filename = "photo.jpg", mime = "") {
  if (isVideoName(filename, mime)) return saveVideo(buffer, filename, mime);
  if (/\.(heic|heif)$/i.test(filename) || /heic|heif/.test(mime)) { // iPhone photos: convert with macOS sips
    const tmpIn = path.join(os.tmpdir(), `spoken-${Date.now()}.heic`), tmpOut = tmpIn.replace(/heic$/, "jpg");
    fs.writeFileSync(tmpIn, buffer);
    try { execFileSync("sips", ["-s", "format", "jpeg", "-Z", "2400", tmpIn, "--out", tmpOut], { stdio: "ignore" }); }
    catch { throw new OpError("Couldn't convert that iPhone photo. Try a JPG or PNG."); }
    buffer = fs.readFileSync(tmpOut); filename = filename.replace(/\.(heic|heif)$/i, ".jpg"); mime = "image/jpeg";
    fs.rmSync(tmpIn, { force: true }); fs.rmSync(tmpOut, { force: true });
  }
  const ext = IMAGE_EXT[mime] || (path.extname(filename).slice(1).toLowerCase().replace("jpeg", "jpg")) || "jpg";
  if (!["jpg", "png", "webp", "gif", "avif"].includes(ext)) throw new OpError("That file type isn't supported. Use a JPG, PNG or WebP photo.");
  const id = `u${Date.now().toString(36)}`;
  fs.writeFileSync(path.join(UPLOADS, `${id}.${ext}`), buffer);
  const name = path.basename(filename, path.extname(filename)).replace(/[_-]+/g, " ").trim() || "photo";
  const entry = { id, kind: "photo", url: `/uploads/${id}.${ext}`, name, at: new Date().toISOString() };
  const all = listUploads(); all.push(entry); writeJson(UPLOAD_INDEX, all);
  return entry;
}
// "my photo", "the latest upload", "the patio photo" -> one of the uploads.
export function matchUpload(query, kind = "photo") {
  const ups = listUploads().filter((u) => (u.kind || "photo") === kind);
  if (!ups.length || !query) return null;
  const q = String(query).toLowerCase();
  const named = ups.slice().reverse().find((u) => u.name.toLowerCase().split(" ").some((w) => w.length > 2 && q.includes(w)));
  if (named) return named;
  if (/\b(my|mine|own|upload|uploaded|latest|newest)\b/.test(q)) return ups[ups.length - 1];
  return null;
}

// ---- Undo / redo: history.json holds earlier versions, redo.json the versions undone since the last new change ----
const REDO = path.join(DATA, "redo.json");
const EMPTY = { __empty: true }; // "no site" (after start over), so undo/redo can step across it
function pushHistory(state) {
  if (!state) return;
  const h = readJson(HISTORY, []); h.push(structuredClone(state)); writeJson(HISTORY, h.slice(-HISTORY_MAX));
  fs.rmSync(REDO, { force: true });
}
export const historyCounts = () => ({ undo: readJson(HISTORY, []).length, redo: readJson(REDO, []).length });
const summaryOf = (s) => (s?.__empty ? "start over" : s?.lastChange?.original?.summary || s?.lastChange?.summary || "last change");

export function redo() {
  const r = readJson(REDO, []);
  const next = r.pop();
  if (!next) throw new OpError("Nothing to redo.");
  const cur = loadSite();
  const h = readJson(HISTORY, []); h.push(cur ? structuredClone(cur) : EMPTY); writeJson(HISTORY, h.slice(-HISTORY_MAX));
  writeJson(REDO, r);
  if (next.__empty) { fs.rmSync(SITE, { force: true }); return { site: null, change: { summary: "Redid: start over", op: "redo", at: new Date().toISOString() } }; }
  const site = next;
  site.lastChange = { summary: `Redid: ${summaryOf(next)}`, sectionId: next.lastChange?.sectionId ?? null, op: "redo", at: new Date().toISOString(), themeChange: true, original: next.lastChange?.original || next.lastChange };
  site.version = (cur?.version || 0) + 1;
  writeJson(SITE, site);
  return { site, change: site.lastChange };
}

export function commit(op, args = {}) {
  const current = loadSite();
  if (["set_image", "add_section", "add_product", "edit_product"].includes(op) && !args.photo) {
    const up = matchUpload(args.query || args.image_query);
    if (up) args = { ...args, photo: up.url };
  }
  if (op === "set_video" && !args.video && !args.remove) {
    const up = matchUpload(args.query || "my latest video", "video");
    if (!up) throw new OpError("No videos uploaded yet. Drag an MP4 into the editor, or say “use the newest video in my Downloads”.");
    args = { ...args, video: up.url, poster: up.poster };
  }
  const { site, change } = applyOp(current, op, args);
  addAltText(site);
  if (current) pushHistory(current); else fs.rmSync(REDO, { force: true });
  writeJson(SITE, site);
  return { site, change };
}

// Every photo gets a description for screen readers: the owner's own words if they gave one,
// else the stock photo's subject, else the uploaded file's name (unless it's a camera name like IMG_1234).
const STOCK_ALT = new Map(PHOTOS.map((p) => [p.id, p.tags]));
export function addAltText(site) {
  if (!site) return site;
  const alt = (site.altText ||= {});
  const ups = listUploads();
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const ids = site.sections.flatMap((s) => [s.image, ...(s.images || [])]).filter(Boolean);
  for (const id of ids) {
    if (alt[id]) continue;
    const tags = STOCK_ALT.get(id);
    const up = ups.find((u) => u.url === id);
    if (tags) alt[id] = cap(tags.slice(0, 3).join(", ").replace(/, ([^,]*)$/, " and $1"));
    else if (up && !/^(img|dsc|pxl|photo|image|screenshot)[ _-]?\d*/i.test(up.name)) alt[id] = cap(up.name);
    else alt[id] = `Photo of ${site.business.name}`;
  }
  for (const id of Object.keys(alt)) if (!ids.includes(id) && !site.altByOwner?.[id]) delete alt[id];
  return site;
}

export function undo() {
  const h = readJson(HISTORY, []);
  const prev = h.pop();
  if (!prev) throw new OpError("Nothing to undo.");
  const cur = loadSite();
  const r = readJson(REDO, []); r.push(cur ? structuredClone(cur) : EMPTY); writeJson(REDO, r.slice(-HISTORY_MAX));
  writeJson(HISTORY, h);
  const undone = cur ? summaryOf(cur) : "start over";
  if (prev.__empty) { fs.rmSync(SITE, { force: true }); return { site: null, change: { summary: `Undid: ${undone}`, op: "undo", at: new Date().toISOString() } }; }
  prev.lastChange = { summary: `Undid: ${undone}`, sectionId: prev.lastChange?.sectionId ?? null, op: "undo", at: new Date().toISOString(), themeChange: true, original: prev.lastChange?.original || prev.lastChange };
  prev.version = (cur?.version || 0) + 1;
  writeJson(SITE, prev);
  return { site: prev, change: prev.lastChange };
}

export function publish(baseUrl) {
  const site = loadSite();
  if (!site) throw new OpError("There's no site to publish yet.");
  pushHistory(site); // so "undo" after publish only undoes the publish
  const slug = slugify(site.business.name);
  const url = `${baseUrl.replace(/\/$/, "")}/s/${slug}`;
  site.published = { slug, url, at: new Date().toISOString(), version: site.version + 1 };
  site.lastChange = { summary: `Published at ${url}`, sectionId: null, op: "publish", at: site.published.at };
  site.version += 1;
  writeJson(path.join(PUBLISHED, `${slug}.json`), site);
  writeJson(SITE, site);
  return { site, change: site.lastChange };
}

export const loadPublished = (slug) => readJson(path.join(PUBLISHED, `${slugify(slug)}.json`), null);

// Back to the empty screen (no site at all). The old site goes into history, so "undo" brings it back.
// ---- Named versions: snapshots of the whole site the owner can return to ("go back to v1") ----
const VERSIONS = path.join(DATA, "versions.json");
export const listVersions = () => readJson(VERSIONS, []);
const versionInfo = (v) => ({ id: v.id, n: v.n, name: v.name, auto: !!v.auto, at: v.at, business: v.site.business.name, sections: v.site.sections.length });
export const versionSummaries = () => listVersions().map(versionInfo);

export function saveVersion(name, { auto = false } = {}) {
  const site = loadSite();
  if (!site) throw new OpError("There's no site to save yet.");
  let all = listVersions();
  const n = (all.reduce((m, v) => Math.max(m, v.n), 0) || 0) + 1;
  const v = { id: `v${n}`, n, name: String(name || site.business.name).trim().slice(0, 60), auto, at: new Date().toISOString(), site: structuredClone(site) };
  all.push(v);
  // keep every named version, but only the 5 newest autosaves
  const autos = all.filter((x) => x.auto);
  if (autos.length > 5) { const drop = new Set(autos.slice(0, autos.length - 5).map((x) => x.id)); all = all.filter((x) => !drop.has(x.id)); }
  writeJson(VERSIONS, all);
  return v;
}

export function findVersion(query) {
  const all = listVersions();
  if (!all.length) throw new OpError("No saved versions yet. Say “save this version” first.");
  const q = String(query || "").toLowerCase().trim();
  const num = q.match(/^(?:v|version\s*)?(\d+)$/) || q.match(/\b(?:v|version)\s*(\d+)\b/);
  if (num) { const v = all.find((x) => x.n === Number(num[1])); if (v) return v; throw new OpError(`There's no v${num[1]}. Saved: ${all.map((x) => `v${x.n} “${x.name}”`).join(", ")}.`); }
  if (!q || /latest|last|newest|most recent/.test(q)) return all[all.length - 1];
  if (/first|original|oldest/.test(q)) return all[0];
  const words = q.replace(/\b(the|website|site|version|one)\b/g, " ").split(/\s+/).filter((w) => w.length > 2);
  const score = (v) => words.filter((w) => `${v.name} ${v.site.business.name} ${v.site.business.type}`.toLowerCase().includes(w)).length;
  const best = all.map((v) => ({ v, s: score(v) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || b.v.n - a.v.n)[0];
  if (best) return best.v;
  throw new OpError(`I couldn't find a version called “${query}”. Saved: ${all.map((x) => `v${x.n} “${x.name}”`).join(", ")}.`);
}

export function loadVersion(query) {
  const v = findVersion(query);
  const current = loadSite();
  pushHistory(current);
  const site = structuredClone(v.site);
  site.version = (current?.version || 0) + 1;
  site.lastChange = { summary: `Opened v${v.n} “${v.name}”`, sectionId: null, op: "load_version", at: new Date().toISOString(), themeChange: true };
  writeJson(SITE, site);
  return { site, change: site.lastChange };
}

export function deleteVersion(id) {
  const all = listVersions();
  const v = all.find((x) => x.id === id) || findVersion(id);
  writeJson(VERSIONS, all.filter((x) => x.id !== v.id));
  return v;
}

// Remove an uploaded photo/video (and its video poster) from disk and from the list.
export function deleteUpload(id) {
  const all = listUploads();
  const u = all.find((x) => x.id === id);
  if (!u) throw new OpError("That file is already gone.");
  for (const f of [u.url, u.poster]) if (f) fs.rmSync(path.join(UPLOADS, path.basename(f)), { force: true });
  writeJson(UPLOAD_INDEX, all.filter((x) => x.id !== id));
  return u;
}

export function startOver() {
  const current = loadSite();
  if (current) try { saveVersion(`Autosave: ${current.business.name}`, { auto: true }); } catch { /* nothing to save */ }
  pushHistory(current);
  fs.rmSync(SITE, { force: true });
  return { site: null, change: { summary: "Started over: blank canvas", op: "start_over", at: new Date().toISOString() } };
}

// Contact-form messages from visitors.
const MESSAGES = path.join(DATA, "messages.json");
export const listMessages = () => readJson(MESSAGES, []);
export function addMessage({ site, name, email, message }) {
  const clean = (v, n) => String(v ?? "").trim().slice(0, n);
  const m = { id: `m${Date.now().toString(36)}`, site: clean(site, 80), name: clean(name, 80), email: clean(email, 120), message: clean(message, 2000), at: new Date().toISOString() };
  if (!m.name || !m.message) throw new OpError("Please add your name and a message.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.email)) throw new OpError("Please enter a valid email address.");
  const all = listMessages(); all.push(m); writeJson(MESSAGES, all.slice(-500));
  return m;
}

// ---- Version history: "what did it look like this morning?", "go back to before the theme change" ----
const when = (iso) => {
  const d = new Date(iso);
  const today = new Date().toLocaleDateString("en-CA") === d.toLocaleDateString("en-CA");
  return today ? `today at ${d.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" })}` : d.toLocaleString("en-CA", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};

// Newest first. steps_back 0 is the site as it is now; pass steps_back to goBack to restore one.
export function listChanges(limit = 10) {
  const all = [loadSite(), ...readJson(HISTORY, []).filter((x) => !x.__empty).slice().reverse()];
  return all.slice(0, Math.max(1, Number(limit) || 10)).map((s, i) => s
    ? { steps_back: i, when: s.lastChange?.at ? when(s.lastChange.at) : "unknown", change: s.lastChange?.summary || "", business: s.business?.name, sections: s.sections.length, theme: s.theme }
    : { steps_back: i, when: "now", change: "Blank canvas (no site)", sections: 0 });
}

// Restore an earlier version by how many changes back, by minutes ago, or by a time ("this morning at 9").
// The version being replaced goes into history, so "undo" returns to it.
export function goBack({ steps_back, minutes_ago, time } = {}) {
  const h = readJson(HISTORY, []).filter((x) => !x.__empty);
  const cur = loadSite();
  if (!h.length) throw new OpError("There are no earlier versions yet.");
  let target;
  if (steps_back !== undefined && steps_back !== null && steps_back !== "") {
    const n = Math.round(Number(steps_back));
    if (!(n >= 1)) throw new OpError("Say how many changes back, like 3, or a time like this morning.");
    target = h[h.length - n] || h[0];
  } else {
    const t = time ? Date.parse(time) : Date.now() - Number(minutes_ago) * 60000;
    if (isNaN(t)) throw new OpError("Say a time (this morning at 9) or how many changes back.");
    const at = (s) => Date.parse(s?.lastChange?.at || 0);
    if (cur && at(cur) <= t) throw new OpError("Nothing has changed since then, so the site already looks like that.");
    target = h.filter((s) => at(s) <= t).pop();
    if (!target) throw new OpError(`The oldest version I have is from ${when(h[0].lastChange?.at).replace(/\.$/, "")}.`);
  }
  const site = structuredClone(target);
  const from = site.lastChange?.at ? when(site.lastChange.at) : "earlier";
  site.lastChange = { summary: `Went back to the version from ${from}${target.lastChange?.summary && target.lastChange.op !== "go_back" ? ` (after: ${target.lastChange.summary.replace(/\.$/, "")})` : ""}. Say “undo” to return.`, sectionId: null, op: "go_back", at: new Date().toISOString(), themeChange: true };
  site.version = (cur?.version || 0) + 1;
  site.published = cur?.published ?? site.published ?? null;
  pushHistory(cur);
  writeJson(SITE, site);
  return { site, change: site.lastChange };
}

// ---- Visitor stats for published pages: visits, call taps, directions taps, per day ----
const STATS = path.join(DATA, "stats.json");
const STAT_KINDS = { view: "visits", call: "calls", directions: "directions" };
export function recordStat(slug, kind) {
  const k = STAT_KINDS[kind];
  if (!k || !slug) return;
  const all = readJson(STATS, {});
  const day = new Date().toLocaleDateString("en-CA");
  const site = (all[slugify(slug)] ||= {});
  const d = (site[day] ||= { visits: 0, calls: 0, directions: 0 });
  d[k] += 1;
  writeJson(STATS, all);
}
export function readStats(slug) {
  const all = readJson(STATS, {});
  const days = all[slugify(slug || "")] || {};
  const sum = (from) => Object.entries(days).filter(([d]) => d >= from).reduce((a, [, v]) => ({ visits: a.visits + v.visits, calls: a.calls + v.calls, directions: a.directions + v.directions }), { visits: 0, calls: 0, directions: 0 });
  const dayStr = (n) => new Date(Date.now() - n * 86400000).toLocaleDateString("en-CA");
  return { today: sum(dayStr(0)), last_7_days: sum(dayStr(6)), all_time: sum("0000"), by_day: Object.entries(days).sort().slice(-14).map(([date, v]) => ({ date, ...v })) };
}

export function reset() {
  for (const f of [SITE, HISTORY, REDO]) fs.rmSync(f, { force: true });
}
