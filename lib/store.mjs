// The site lives in data/site.json. Every change keeps the previous version in data/history.json for undo.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import os from "node:os";
import { applyOp, OpError, slugify } from "./ops.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// SPOKEN_DATA lets tests run against their own copy without touching the live site.
export const DATA = process.env.SPOKEN_DATA || path.join(ROOT, "data");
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
  if (/\b(my|mine|own|upload|uploaded|latest|newest|last|recent|new)\b/.test(q)) return ups[ups.length - 1];
  return null;
}

export function commit(op, args = {}) {
  const current = loadSite();
  if ((op === "set_image" || op === "add_section") && !args.photo) {
    const up = matchUpload(args.query || args.image_query);
    if (up) args = { ...args, photo: up.url };
  }
  if (op === "set_video" && !args.video && !args.remove) {
    const up = matchUpload(args.query || "my latest video", "video");
    if (!up) throw new OpError("No videos uploaded yet. Drag an MP4 into the editor, or say “use the newest video in my Downloads”.");
    args = { ...args, video: up.url, poster: up.poster };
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

export function reset() {
  for (const f of [SITE, HISTORY]) fs.rmSync(f, { force: true });
}
