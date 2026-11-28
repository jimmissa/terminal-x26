// The site lives in data/site.json. Every change keeps the previous version in data/history.json for undo.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyOp, OpError, slugify } from "./ops.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DATA = path.join(ROOT, "data");
const SITE = path.join(DATA, "site.json");
const HISTORY = path.join(DATA, "history.json");
const PUBLISHED = path.join(DATA, "published");
fs.mkdirSync(PUBLISHED, { recursive: true });

const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fallback; } };
const writeJson = (f, v) => { const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(v, null, 1)); fs.renameSync(tmp, f); };

export const loadSite = () => readJson(SITE, null);

export function commit(op, args) {
  const current = loadSite();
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
