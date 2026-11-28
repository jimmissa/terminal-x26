// The site lives in data/site.json. Every change keeps the previous version in data/history.json for undo.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import os from "node:os";
import { applyOp, OpError, slugify, findSection } from "./ops.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DATA = path.join(ROOT, "data");
const SITE = path.join(DATA, "site.json");
const HISTORY = path.join(DATA, "history.json");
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
export function saveUpload(buffer, filename = "photo.jpg", mime = "") {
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
  const entry = { id, url: `/uploads/${id}.${ext}`, name, at: new Date().toISOString() };
  const all = listUploads(); all.push(entry); writeJson(UPLOAD_INDEX, all);
  return entry;
}
// "my photo", "the latest upload", "the patio photo" -> one of the uploads.
export function matchUpload(query) {
  const ups = listUploads();
  if (!ups.length || !query) return null;
  const q = String(query).toLowerCase();
  const named = ups.slice().reverse().find((u) => u.name.toLowerCase().split(" ").some((w) => w.length > 2 && q.includes(w)));
  if (named) return named;
  if (/\b(my|mine|own|upload|uploaded|latest|newest|last|recent|new)\b/.test(q)) return ups[ups.length - 1];
  return null;
}

// Find a photo on this Mac: an exact path, or the newest image in Downloads/Desktop/Pictures (optionally matching a name).
const IMG_FILE = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i;
export function addPhotoFromFile(args = {}) {
  const current = loadSite();
  if (!current) throw new OpError("There's no site yet. Say what your business is and I'll build one.");
  findSection(current, args.section || "hero"); // fail before saving anything if the section doesn't exist
  const home = os.homedir();
  let file;
  if (args.path) {
    file = String(args.path).replace(/^~(?=\/)/, home);
    if (!fs.existsSync(file)) throw new OpError(`I couldn't find ${file}.`);
  } else {
    const dir = path.join(home, { downloads: "Downloads", desktop: "Desktop", pictures: "Pictures" }[String(args.folder || "downloads").toLowerCase()] || "Downloads");
    const want = String(args.name || "").toLowerCase();
    const files = fs.readdirSync(dir).filter((f) => IMG_FILE.test(f) && (!want || f.toLowerCase().includes(want)))
      .map((f) => ({ f: path.join(dir, f), t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
    if (!files.length) throw new OpError(`No ${want ? `photos matching “${want}”` : "photos"} in your ${path.basename(dir)} folder.`);
    file = files[0].f;
  }
  const up = saveUpload(fs.readFileSync(file), path.basename(file));
  const { site, change } = commit("set_image", { section: args.section || "hero", photo: up.url });
  change.summary = `${change.summary} (${path.basename(file)})`;
  return { site, change, upload: up };
}

export function commit(op, args = {}) {
  const current = loadSite();
  if ((op === "set_image" || op === "add_section") && !args.photo) {
    const up = matchUpload(args.query || args.image_query);
    if (up) args = { ...args, photo: up.url };
  }
  const { site, change } = applyOp(current, op, args);
  if (current) {
    const h = readJson(HISTORY, []);
    h.push(current);
    writeJson(HISTORY, h.slice(-50));
  }
  writeJson(SITE, site);
  return { site, change };
}

export function undo() {
  const h = readJson(HISTORY, []);
  const prev = h.pop();
  if (!prev) throw new OpError("Nothing to undo.");
  const undone = loadSite()?.lastChange?.summary || "start over";
  prev.lastChange = { summary: `Undid: ${undone || "last change"}`, sectionId: prev.lastChange?.sectionId ?? null, op: "undo", at: new Date().toISOString(), themeChange: true };
  prev.version = (loadSite()?.version || 0) + 1;
  writeJson(HISTORY, h);
  writeJson(SITE, prev);
  return { site: prev, change: prev.lastChange };
}

export function publish(baseUrl) {
  const site = loadSite();
  if (!site) throw new OpError("There's no site to publish yet.");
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
export function startOver() {
  const current = loadSite();
  if (current) { const h = readJson(HISTORY, []); h.push(current); writeJson(HISTORY, h.slice(-50)); }
  fs.rmSync(SITE, { force: true });
  return { site: null, change: { summary: "Started over: blank canvas", op: "start_over", at: new Date().toISOString() } };
}

export function reset() {
  for (const f of [SITE, HISTORY]) fs.rmSync(f, { force: true });
}
