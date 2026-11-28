// Spoken web app: serves the live editor, the published sites, and the API the VoiceOS tools call.
// Run: node server.mjs   (PORT defaults to 4426; set PUBLIC_URL to a tunnel URL for public links)
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT, DATA, UPLOADS, loadSite, commit, undo, publish, loadPublished, reset, startOver, saveUpload, listUploads, listMessages, addMessage } from "./lib/store.mjs";
import { OpError, describeSite } from "./lib/ops.mjs";
import { renderDocument } from "./public/render.mjs";

const PORT = Number(process.env.PORT || 4426);
const lanIp = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === "IPv4" && !i.internal)?.address || "localhost";
const baseUrl = () => process.env.PUBLIC_URL || `http://${lanIp}:${PORT}`;
const PUBLIC = path.join(ROOT, "public");
const TYPES = { ".mp4": "video/mp4", ".webm": "video/webm", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif", ".html": "text/html; charset=utf-8", ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

// Live updates: every open editor holds a Server-Sent Events stream. Any change to data/site.json
// (from this server or from the VoiceOS integration writing the file directly) is pushed to all of them.
const clients = new Set();
// Changes whenever the server restarts with updated files, so open editors know to reload.
const VERSION = String(Math.max(...fs.readdirSync(path.join(ROOT, "public")).map((f) => fs.statSync(path.join(ROOT, "public", f)).mtimeMs)));
let lastSent = "";
function broadcast() {
  const site = loadSite();
  const payload = JSON.stringify({ site });
  if (payload === lastSent) return;
  lastSent = payload;
  for (const res of clients) res.write(`data: ${payload}\n\n`);
}
let timer;
fs.watch(DATA, (_e, file) => { if (file === "site.json") { clearTimeout(timer); timer = setTimeout(broadcast, 30); } });
setInterval(() => { for (const res of clients) res.write(": ping\n\n"); }, 15000);

const send = (res, code, body, type = "application/json") => {
  res.writeHead(code, { "content-type": type, "access-control-allow-origin": "*", "cache-control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req) => new Promise((ok) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch { ok({}); } }); });

function runOp(op, args) {
  if (op === "undo") return undo();
  if (op === "publish") return publish(baseUrl());
  if (op === "start_over") return startOver();
  if (op === "reset") { reset(); return { site: null, change: { summary: "Cleared the site" } }; }
  return commit(op, args || {});
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;
  try {
    if (req.method === "OPTIONS") return send(res, 204, "");
    if (p === "/api/events") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive", "access-control-allow-origin": "*" });
      res.write(`event: version\ndata: ${JSON.stringify({ version: VERSION })}\n\n`);
      res.write(`data: ${JSON.stringify({ site: loadSite() })}\n\n`);
      clients.add(res);
      req.on("close", () => clients.delete(res));
      return;
    }
    if (p === "/api/uploads") return send(res, 200, { uploads: listUploads() });
    if (p === "/api/upload" && req.method === "POST") {
      const chunks = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > 400e6) return send(res, 413, { ok: false, message: "That file is over 400 MB." }); chunks.push(c); }
      try {
        const up = saveUpload(Buffer.concat(chunks), decodeURIComponent(req.headers["x-filename"] || "photo.jpg"), req.headers["content-type"] || "");
        for (const r of clients) r.write(`event: uploads\ndata: ${JSON.stringify({ uploads: listUploads() })}\n\n`);
        // Optionally place it straight away: ?section=hero|about|gallery
        const section = url.searchParams.get("section");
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
    if (p === "/api/messages" && req.method === "GET") return send(res, 200, { messages: listMessages().slice().reverse() });
    if (p === "/api/messages" && req.method === "POST") {
      try {
        const m = addMessage(await readBody(req));
        for (const c of clients) c.write(`event: inbox\ndata: ${JSON.stringify(m)}\n\n`);
        return send(res, 200, { ok: true, message: "Thanks! Your message was sent." });
      } catch (e) { if (e instanceof OpError) return send(res, 200, { ok: false, message: e.message }); throw e; }
    }
    if (p === "/api/site") return send(res, 200, { site: loadSite(), summary: describeSite(loadSite()), baseUrl: baseUrl() });
    if (p === "/api/op" && req.method === "POST") {
      const { op, args } = await readBody(req);
      try {
        const { site, change } = runOp(op, args);
        broadcast();
        return send(res, 200, { ok: true, message: change.summary, change, site: site ? describeSite(site) : { exists: false } });
      } catch (e) {
        if (e instanceof OpError) return send(res, 200, { ok: false, message: e.message });
        throw e;
      }
    }
    if (p.startsWith("/s/")) {
      const site = loadPublished(p.slice(3));
      return site ? send(res, 200, renderDocument(site), TYPES[".html"]) : send(res, 404, "Not published yet.", "text/plain");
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
