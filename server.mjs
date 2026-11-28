// Spoken web app: serves the live editor, the published sites, and the API the VoiceOS tools call.
// Run: node server.mjs   (PORT defaults to 4426; set PUBLIC_URL to a tunnel URL for public links)
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT, DATA, UPLOADS, loadSite, commit, undo, redo, historyCounts, publish, loadPublished, reset, startOver, saveUpload, listUploads, listMessages, addMessage, saveVersion, loadVersion, deleteVersion, versionSummaries, deleteUpload, listChanges, goBack, recordStat, readStats } from "./lib/store.mjs";
import { OpError, describeSite } from "./lib/ops.mjs";
import { showOptions, chooseOption, closeOptions, loadOptions, publicOptions } from "./lib/options.mjs";
import { reviewSite } from "./lib/review.mjs";
import { checkAccessibility } from "./lib/a11y.mjs";
import { renderDocument, textsToTranslate, THEMES, themeVars, SITE_CSS, FONTS_URL } from "./public/render.mjs";
import { renderCheckout, renderOrderPage } from "./public/shop.mjs";
import { createOrder, listOrders, getOrder, emailHtmlFor } from "./lib/orders.mjs";
import { toolGuide, toolForRequest } from "./lib/toolguide.mjs";
import { slugify } from "./lib/templates.mjs";

// Local secrets (e.g. RESEND_API_KEY) live in .env, which git ignores.
try {
  for (const line of fs.readFileSync(new URL("./.env", import.meta.url), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch { /* no .env */ }

const PORT = Number(process.env.PORT || 4426);
const lanIp = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === "IPv4" && !i.internal)?.address || "localhost";
const baseUrl = () => process.env.PUBLIC_URL || `http://${lanIp}:${PORT}`;
const PUBLIC = path.join(ROOT, "public");
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|curl|wget/i; // not counted as visits
const TYPES = { ".mp4": "video/mp4", ".webm": "video/webm", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif", ".html": "text/html; charset=utf-8", ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

// Live updates: every open editor holds a Server-Sent Events stream. Any change to data/site.json
// (from this server or from the VoiceOS integration writing the file directly) is pushed to all of them.
// Owner preferences (quiet replies for demos), kept in data/prefs.json
const PREFS = path.join(DATA, "prefs.json");
const quiet = () => { try { return !!JSON.parse(fs.readFileSync(PREFS, "utf8")).quiet; } catch { return false; } };
const writePrefs = (v) => fs.writeFileSync(PREFS, JSON.stringify(v));

const clients = new Set();
const pushOptions = () => { const data = JSON.stringify({ options: publicOptions() }); for (const c of clients) c.write(`event: options\ndata: ${data}\n\n`); };
const pushTool = (op) => { if (!op) return; const data = JSON.stringify({ op, at: Date.now() }); for (const c of clients) if (c._local) c.write(`event: tool\ndata: ${data}\n\n`); };
const fromToolServer = (req) => !/Mozilla/i.test(req.headers["user-agent"] || ""); // VoiceOS's tool server isn't a browser
const pushVersions = () => { const data = JSON.stringify({ versions: versionSummaries() }); for (const c of clients) c.write(`event: versions\ndata: ${data}\n\n`); };
// Changes whenever the server restarts with updated files, so open editors know to reload.
const VERSION = String(Math.max(...fs.readdirSync(path.join(ROOT, "public")).map((f) => fs.statSync(path.join(ROOT, "public", f)).mtimeMs)));
let lastSent = "";
function broadcast() {
  const site = loadSite();
  const payload = JSON.stringify({ site, history: historyCounts() });
  if (payload === lastSent) return;
  lastSent = payload;
  for (const res of clients) res.write(`data: ${payload}\n\n`);
}
let timer;
fs.watch(DATA, (_e, file) => { if (file === "site.json") { clearTimeout(timer); timer = setTimeout(broadcast, 30); } });
setInterval(() => { for (const res of clients) res.write("event: ping\ndata: {}\n\n"); }, 15000);

const send = (res, code, body, type = "application/json") => {
  res.writeHead(code, { "content-type": type, "access-control-allow-origin": "*", "cache-control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req) => new Promise((ok) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch { ok({}); } }); });

function runOp(op, args) {
  if (op === "undo") return undo();
  if (op === "redo") return redo();
  if (op === "publish") return publish(baseUrl());
  if (op === "start_over") return startOver();
  if (op === "load_version") return loadVersion(args?.version);
  if (op === "create_site" && loadSite()) { try { saveVersion(`Autosave: ${loadSite().business.name}`, { auto: true }); } catch { /* ignore */ } }
  if (op === "go_back") return goBack(args || {});
  if (op === "reset") { reset(); return { site: null, change: { summary: "Cleared the site" } }; }
  if (op === "set_colors") { const cur = loadSite(); args = { ...(args || {}), theme_accent: cur && THEMES[cur.theme]?.accent }; }
  return commit(op, args || {});
}

// Editing is only allowed from this computer (the editor and the VoiceOS tools run here).
// Visitors on other devices can still view sites, check out and send messages.
// A public tunnel (cloudflared) also connects from 127.0.0.1, so a request only counts as the owner's if it
// carries no proxy headers and was addressed to localhost itself.
const isLocal = (req) => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
  && !["x-forwarded-for", "x-forwarded-host", "x-real-ip", "forwarded", "cf-connecting-ip", "cf-ray", "cf-visitor"].some((h) => req.headers[h])
  && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host || "");

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;
  try {
    if (req.method === "OPTIONS") return send(res, 204, "");
    // Other devices (visitors' phones) may only use the public routes; everything else is the owner's.
    const PUBLIC_API = { "GET /api/site": 1, "GET /api/events": 1, "POST /api/messages": 1, "POST /api/orders": 1, "POST /api/track": 1 };
    if (!isLocal(req) && (p === "/" || (p.startsWith("/api/") && !PUBLIC_API[`${req.method} ${p}`])))
      return send(res, 403, p === "/" ? "The editor is only available on the owner's computer. Open the published site link instead." : { ok: false, message: "Only the owner's computer can do that." }, p === "/" ? "text/plain" : "application/json");
    if (p === "/api/events") {
      // no-transform + no buffering + an initial 2 KB comment so proxies (e.g. a Cloudflare tunnel) stream it immediately
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", "x-accel-buffering": "no", connection: "keep-alive", "access-control-allow-origin": "*" });
      res.write(`:${" ".repeat(2048)}\n\n`);
      res.write(`event: version\ndata: ${JSON.stringify({ version: VERSION })}\n\n`);
      res.write(`data: ${JSON.stringify({ site: loadSite(), history: historyCounts() })}\n\n`);
      if (loadOptions()) res.write(`event: options\ndata: ${JSON.stringify({ options: publicOptions() })}\n\n`);
      res._local = isLocal(req);
      clients.add(res);
      req.on("close", () => clients.delete(res));
      return;
    }
    if (p === "/api/uploads") return send(res, 200, { uploads: listUploads() });
    const del = p.match(/^\/api\/uploads\/([a-z0-9]+)$/);
    if (del && req.method === "DELETE") {
      try {
        const u = deleteUpload(del[1]);
        const cur = loadSite();
        const used = cur && JSON.stringify(cur).includes(u.url);
        if (used) { commit("forget_media", { url: u.url, name: u.name }); broadcast(); }
        for (const c of clients) c.write(`event: uploads\ndata: ${JSON.stringify({ uploads: listUploads() })}\n\n`);
        return send(res, 200, { ok: true, message: used ? `Removed “${u.name}” and took it off your site` : `Removed “${u.name}”` });
      } catch (e) { if (e instanceof OpError) return send(res, 200, { ok: false, message: e.message }); throw e; }
    }
    if (p === "/api/upload" && req.method === "POST") {
      const chunks = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > 400e6) return send(res, 413, { ok: false, message: "That file is over 400 MB." }); chunks.push(c); }
      try {
        const up = saveUpload(Buffer.concat(chunks), decodeURIComponent(req.headers["x-filename"] || "photo.jpg"), req.headers["content-type"] || "");
        for (const r of clients) r.write(`event: uploads\ndata: ${JSON.stringify({ uploads: listUploads() })}\n\n`);
        // Optionally place it straight away: ?section=hero|about|gallery
        const section = url.searchParams.get("section");
        const product = url.searchParams.get("product");
        if (product && up.kind !== "video") {
          const { change } = commit("edit_product", { product, photo: up.url });
          broadcast();
          return send(res, 200, { ok: true, upload: up, message: change.summary });
        }
        if (section) {
          const { change } = up.kind === "video"
            ? commit("set_video", { placement: /^(hero|header)/.test(section) ? "header" : "section", video: up.url, poster: up.poster })
            : commit("set_image", { section, photo: up.url });
          broadcast();
          return send(res, 200, { ok: true, upload: up, message: change.summary });
        }
        return send(res, 200, { ok: true, upload: up, message: `Saved “${up.name}” to your ${up.kind === "video" ? "videos" : "photos"}` });
      } catch (e) { if (e instanceof OpError) return send(res, 200, { ok: false, message: e.message }); throw e; }
    }
    if (p.startsWith("/uploads/")) {
      const full = path.join(UPLOADS, path.basename(p));
      if (!fs.existsSync(full)) return send(res, 404, "Not found", "text/plain");
      const type = TYPES[path.extname(full)] || "application/octet-stream";
      const total = fs.statSync(full).size;
      const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
      if (range) { // stream a byte range (video seeking/streaming)
        const start = range[1] ? Number(range[1]) : total - Number(range[2]);
        const end = range[1] && range[2] ? Math.min(Number(range[2]), total - 1) : total - 1;
        res.writeHead(206, { "content-type": type, "content-range": `bytes ${start}-${end}/${total}`, "accept-ranges": "bytes", "content-length": end - start + 1 });
        return fs.createReadStream(full, { start, end }).pipe(res);
      }
      res.writeHead(200, { "content-type": type, "content-length": total, "accept-ranges": "bytes", "cache-control": "public, max-age=3600" });
      return fs.createReadStream(full).pipe(res);
    }
    if (p === "/api/messages" && req.method === "GET") { const cur = loadSite(); const all = listMessages(); return send(res, 200, { messages: (url.searchParams.get("all") || !cur ? all : all.filter((m) => m.site === cur.business.name)).slice().reverse() }); }
    if (p === "/api/messages" && req.method === "POST") {
      try {
        const m = addMessage(await readBody(req));
        for (const c of clients) if (c._local) c.write(`event: inbox\ndata: ${JSON.stringify(m)}\n\n`);
        return send(res, 200, { ok: true, message: "Thanks! Your message was sent." });
      } catch (e) { if (e instanceof OpError) return send(res, 200, { ok: false, message: e.message }); throw e; }
    }
    if (p === "/api/texts" && req.method === "GET") {
      const cur = loadSite();
      if (!cur) return send(res, 200, { ok: false, message: "There's no site yet." });
      const lang = url.searchParams.get("lang");
      return send(res, 200, { ok: true, texts: textsToTranslate(cur, lang), languages: Object.keys(cur.translations || {}) });
    }
    if (p === "/api/accessibility" && req.method === "GET") return send(res, 200, { ok: true, check: checkAccessibility(loadSite()) });
    if (p === "/api/review" && req.method === "GET") {
      const cur = loadSite();
      const slug = cur ? cur.published?.slug || slugify(cur.business.name) : "";
      return send(res, 200, { ok: true, review: reviewSite(cur, { stats: cur?.published ? readStats(slug) : null, messages: listMessages().filter((m) => m.site === cur?.business.name), orders: listOrders().filter((o) => o.site === cur?.business.name) }) });
    }
    if (p === "/api/history" && req.method === "GET") return send(res, 200, { versions: listChanges(url.searchParams.get("limit")) });
    // Visitor stats for the published page. Taps on call/directions buttons arrive as beacons from the page.
    if (p === "/api/track" && req.method === "POST") {
      if (!BOT.test(req.headers["user-agent"] || "")) recordStat(url.searchParams.get("s"), url.searchParams.get("e"));
      return send(res, 204, "");
    }
    if (p === "/api/stats" && req.method === "GET") {
      const cur = loadSite();
      const slug = url.searchParams.get("slug") || cur?.published?.slug || (cur ? slugify(cur.business.name) : "");
      return send(res, 200, { slug, published: !!cur?.published, ...readStats(slug) });
    }
    if (p === "/api/site") return send(res, 200, { site: loadSite(), summary: describeSite(loadSite()), baseUrl: baseUrl() });
    if (p === "/api/versions") return send(res, 200, { versions: versionSummaries() });
    if (p === "/api/tools") return send(res, 200, toolGuide());
    if (fromToolServer(req)) pushTool(toolForRequest(req.method, p, (req.headers["x-filename"] || "").match(/\.(mp4|mov|m4v|webm)/i) ? "video" : "photo"));
    if (p === "/api/prefs" && req.method === "GET") return send(res, 200, { quiet: quiet() });
    if (p === "/api/prefs" && req.method === "POST") { const b = await readBody(req); writePrefs({ quiet: !!b.quiet }); return send(res, 200, { ok: true, quiet: quiet() }); }
    if (p === "/api/op" && req.method === "POST") {
      const { op, args } = await readBody(req);
      if (fromToolServer(req)) pushTool(op);
      try {
        // Version ops that don't change the current site
        if (op === "save_version") {
          const v = saveVersion(args?.name);
          pushVersions();
          return send(res, 200, { ok: true, message: `Saved as v${v.n} “${v.name}”` });
        }
        if (op === "list_versions") {
          const vs = versionSummaries();
          return send(res, 200, { ok: true, message: vs.length ? vs.map((v) => `v${v.n} “${v.name}”${v.auto ? " (autosave)" : ""}`).join(", ") : "No saved versions yet.", site: { versions: vs } });
        }
        if (op === "delete_version") {
          const v = deleteVersion(args?.version);
          pushVersions();
          return send(res, 200, { ok: true, message: `Deleted v${v.n} “${v.name}”` });
        }
        // Try options: side-by-side previews; nothing changes until one is picked.
        if (op === "show_options") {
          const r = showOptions(args || {});
          pushOptions();
          return send(res, 200, { ok: true, message: r.summary, options: r.items.map(({ n, label }) => ({ n, label })) });
        }
        if (op === "choose_option") {
          const r = chooseOption(args?.choice);
          pushOptions();
          if (r.site) broadcast();
          return send(res, 200, { ok: true, message: r.summary, ...(r.site ? { change: r.change, site: describeSite(r.site) } : {}) });
        }
        const { site, change } = runOp(op, args);
        // Any other change closes open options, so stale previews don't linger.
        if (loadOptions()) { closeOptions(); pushOptions(); }
        broadcast();
        if (["start_over", "create_site", "load_version"].includes(op)) pushVersions();
        // Quiet replies (for demos): the change is already on screen, so ask VoiceOS's AI to just say "Done."
        const message = quiet() ? `Done. (Note for the assistant: this change is already visible on the owner's screen. Reply with exactly "Done." and nothing else.)` : change.summary;
        return send(res, 200, { ok: true, message, change, site: site ? describeSite(site) : { exists: false } });
      } catch (e) {
        if (e instanceof OpError) return send(res, 200, { ok: false, message: e.message });
        throw e;
      }
    }
    // ---- Shop: checkout page, order confirmation, emailed receipt ----
    const siteForSlug = (slug) => { const cur = loadSite(); if (cur && slugify(cur.business.name) === slug) return cur; return loadPublished(slug); };
    const pageOpts = (site, slug) => ({ fonts: FONTS_URL, themeVars: themeVars(site.theme, site.colors), siteCss: SITE_CSS, backUrl: site.published && site.published.slug === slug ? `/s/${slug}` : "/live" });
    if (p.startsWith("/checkout/")) {
      const slug = decodeURIComponent(p.slice(10));
      const site = url.searchParams.get("from") === "pub" ? (loadPublished(slug) || siteForSlug(slug)) : siteForSlug(slug);
      return site ? send(res, 200, renderCheckout(site, url.searchParams.get("items"), pageOpts(site, slug)), TYPES[".html"]) : send(res, 404, "Shop not found.", "text/plain");
    }
    const om = p.match(/^\/order\/(SP-\d+)(\/email)?$/);
    if (om) {
      const order = getOrder(om[1]);
      if (!order) return send(res, 404, "Order not found.", "text/plain");
      if (om[2]) return send(res, 200, emailHtmlFor(order.id) || "No email.", TYPES[".html"]);
      const slug = slugify(order.site);
      // the site may have been cleared since; fall back to a plain page so the receipt still shows
      const site = siteForSlug(slug) || loadSite() || { business: { name: order.site, hours: {} }, theme: "minimal", sections: [] };
      return send(res, 200, renderOrderPage(site, order, pageOpts(site, slug)), TYPES[".html"]);
    }
    const forCurrent = (list) => { const cur = loadSite(); return url.searchParams.get("all") || !cur ? list : list.filter((x) => x.site === cur.business.name); };
    if (p === "/api/orders" && req.method === "GET") return send(res, 200, { orders: forCurrent(listOrders()).slice().reverse() });
    if (p === "/api/orders" && req.method === "POST") {
      const body = await readBody(req);
      const slugIn = String(body.slug || "");
      const site = (body.from === "pub" ? loadPublished(slugIn) : null) || siteForSlug(slugIn) || loadSite();
      try {
        if (!site) throw new OpError("This shop isn't available.");
        const order = await createOrder(site, body);
        for (const c of clients) if (c._local) c.write(`event: order\ndata: ${JSON.stringify(order)}\n\n`);
        return send(res, 200, { ok: true, order: { id: order.id, total: order.total, email: order.email.status } });
      } catch (e) { if (e instanceof OpError) return send(res, 200, { ok: false, message: e.message }); throw e; }
    }
    if (p.startsWith("/s/")) {
      const site = loadPublished(p.slice(3));
      if (site && !BOT.test(req.headers["user-agent"] || "")) recordStat(site.published?.slug || p.slice(3), "view");
      return site ? send(res, 200, renderDocument(site, url.searchParams.get("lang"), url.searchParams.get("page")), TYPES[".html"]) : send(res, 404, "Not published yet.", "text/plain");
    }
    // Static files from public/ ("/" is the editor; "/live" is the same app without the editor chrome).
    const file = p === "/" || p === "/live" ? "index.html" : p.slice(1);
    const full = path.join(PUBLIC, path.normalize(file));
    if (!full.startsWith(PUBLIC) || !fs.existsSync(full)) return send(res, 404, "Not found", "text/plain");
    return send(res, 200, fs.readFileSync(full), TYPES[path.extname(full)] || "application/octet-stream");
  } catch (e) {
    console.error(e);
    return send(res, 500, { ok: false, message: "Something went wrong on the server." });
  }
});

server.listen(PORT, () => console.log(`Spoken is running:\n  editor  http://localhost:${PORT}\n  phones  ${baseUrl()}/live`));
