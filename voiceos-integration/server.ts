// Spoken's VoiceOS integration: an MCP server (stdio) whose tools edit the website in the Spoken web app.
// Each tool posts to the web app's API; the open editor updates live. If the web app isn't reachable,
// the tool edits the site file directly and the editor still picks the change up when it's running.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { watch, existsSync, readdirSync, statSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { TOOLS as INITIAL_TOOLS } from "./tools.mjs";
import { buildGlance } from "./glance.mjs";

// The tool list reloads itself when tools.mjs changes, and VoiceOS is told to re-read it,
// so new tools work without reconnecting the integration.
let TOOLS = INITIAL_TOOLS;

const APP_URL = (process.env.SPOKEN_URL || "http://localhost:4426").replace(/\/$/, "");
const PROJECT_DIR = process.env.SPOKEN_DIR || "/Users/jimmyissa/Documents/terminal-x26";

type Result = { ok: boolean; message: string; site?: unknown; change?: unknown };

// Photos live on the owner's Mac, where this tool server runs. It finds the file and uploads it to the
// Spoken web app, which may be on another machine. The web app itself never reads the owner's disk.
const PHOTO = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i;
const VID = /\.(mp4|mov|m4v|webm)$/i;
const FOLDERS: Record<string, string> = { downloads: "Downloads", desktop: "Desktop", pictures: "Pictures", movies: "Movies" };
function findPhotoFile(args: Record<string, unknown>, kind: "photo" | "video" = "photo"): string {
  const IMG = kind === "video" ? VID : PHOTO;
  const home = homedir();
  if (args.path) {
    const p = String(args.path).replace(/^~(?=\/)/, home);
    if (!existsSync(p)) throw new Error(`I couldn't find ${p}.`);
    if (!IMG.test(p)) throw new Error(kind === "video" ? "That file isn't a video. Use an MP4 or MOV." : "That file isn't a photo. Use a JPG, PNG, WebP or iPhone HEIC.");
    return p;
  }
  const dir = join(home, FOLDERS[String(args.folder || "downloads").toLowerCase()] || "Downloads");
  const want = String(args.name || "").toLowerCase();
  const files = readdirSync(dir).filter((f) => IMG.test(f) && (!want || f.toLowerCase().includes(want)))
    .map((f) => ({ f: join(dir, f), t: statSync(join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
  const noun = kind === "video" ? "videos" : "photos";
  if (!files.length) throw new Error(`No ${want ? `${noun} matching “${want}”` : noun} in your ${basename(dir)} folder.`);
  return files[0].f;
}
async function uploadPhotoFile(args: Record<string, unknown>, kind: "photo" | "video" = "photo"): Promise<Result> {
  let file: string;
  try { file = findPhotoFile(args, kind); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const section = kind === "video" ? (String(args.placement || "header") === "section" ? "video" : "hero") : String(args.section || "header");
  try {
    const target = args.product && kind === "photo" ? `product=${encodeURIComponent(String(args.product))}` : `section=${encodeURIComponent(section)}`;
    const r = await fetch(`${APP_URL}/api/upload?${target}`, {
      method: "POST", headers: { "x-filename": encodeURIComponent(basename(file)) }, body: readFileSync(file), signal: AbortSignal.timeout(kind === "video" ? 240000 : 30000),
    }).then((r) => r.json());
    return r.ok ? { ok: true, message: `${r.message} (${basename(file)})` } : { ok: false, message: r.message };
  } catch {
    return { ok: false, message: "Couldn't reach the Spoken web app to upload the photo." };
  }
}

async function callApp(op: string, args: Record<string, unknown>): Promise<Result> {
  if (op === "photo_file") return uploadPhotoFile(args);
  if (op === "video_file") return uploadPhotoFile(args, "video");
  if (op === "orders") {
    try {
      const r = await fetch(`${APP_URL}/api/orders`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
      const all = r.orders || [];
      const sales = all.reduce((a: number, o: { total: number }) => a + o.total, 0);
      const list = all.slice(0, Number(args.limit) || 5).map((o: any) => ({ id: o.id, customer: o.customer.name, items: o.lines.map((l: any) => `${l.qty}x ${l.name}`).join(", "), total: `$${o.total.toFixed(2)}`, email: o.email.status, at: o.at }));
      return { ok: true, message: all.length ? `${all.length} order${all.length === 1 ? "" : "s"}, $${sales.toFixed(2)} in sales; newest ${list[0].id} from ${list[0].customer}.` : "No orders yet.", site: { orders: list } };
    } catch { return { ok: false, message: "Couldn't reach the Spoken web app." }; }
  }
  if (op === "messages") {
    try {
      const r = await fetch(`${APP_URL}/api/messages`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
      const list = (r.messages || []).slice(0, Number(args.limit) || 5);
      return { ok: true, message: list.length ? `${r.messages.length} message${r.messages.length === 1 ? "" : "s"}; newest from ${list[0].name}.` : "No messages yet.", site: { messages: list } };
    } catch { return { ok: false, message: "Couldn't reach the Spoken web app." }; }
  }
  if (op === "stats") {
    try {
      const r = await fetch(`${APP_URL}/api/stats`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
      const n = (v: number, w: string) => `${v} ${w}${v === 1 ? "" : "s"}`;
      const line = (x: { visits: number; calls: number; directions: number }) => `${n(x.visits, "visit")}, ${n(x.calls, "call tap")}, ${n(x.directions, "directions tap")}`;
      const message = !r.published ? "The site isn't published yet, so there are no visitor stats. Say “publish it” to go live."
        : `Today: ${line(r.today)}. Last 7 days: ${line(r.last_7_days)}.`;
      return { ok: true, message, site: { published: !!r.published, today: r.today, last_7_days: r.last_7_days, all_time: r.all_time, by_day: r.by_day } };
    } catch { return { ok: false, message: "Couldn't reach the Spoken web app." }; }
  }
  if (op === "a11y") {
    try {
      const r = await fetch(`${APP_URL}/api/accessibility`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
      const c = r.check;
      const fixes = c.issues.map((s: any, i: number) => `${i + 1}. ${s.title}: ${s.why} (say: “${s.say}”)`).join(" ");
      return { ok: true, message: `Accessibility ${c.score}/100. ${c.issues.length ? `To fix: ${fixes}` : "Nothing to fix."} Already good: ${c.passed.join("; ")}.`, site: c };
    } catch { return { ok: false, message: "Couldn't reach the Spoken web app." }; }
  }
  if (op === "review") {
    try {
      const r = await fetch(`${APP_URL}/api/review`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
      const v = r.review;
      const tips = v.suggestions.map((s: any, i: number) => `${i + 1}. ${s.title}: ${s.why} (say: “${s.say}”)`).join(" ");
      return { ok: true, message: `${v.verdict}, ${v.score}/100.${v.good.length ? ` Going well: ${v.good.join(", ")}.` : ""} ${v.suggestions.length ? `Best next steps: ${tips}` : "Nothing important is missing."}`, site: v };
    } catch { return { ok: false, message: "Couldn't reach the Spoken web app." }; }
  }
  if (op === "texts") {
    try {
      const r = await fetch(`${APP_URL}/api/texts${args.code ? `?lang=${encodeURIComponent(String(args.code))}` : ""}`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
      if (!r.ok) return { ok: false, message: r.message };
      return { ok: true, message: r.texts.length ? `${r.texts.length} texts to translate. Translate each one and send them back with spoken_add_language, keeping the keys.` : "Everything is already translated for that language.", site: { texts: r.texts } };
    } catch { return { ok: false, message: "Couldn't reach the Spoken web app." }; }
  }
  if (op === "history") {
    try {
      const r = await fetch(`${APP_URL}/api/history?limit=${Number(args.limit) || 10}`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
      const v = r.versions || [];
      return { ok: true, message: v.length > 1 ? `${v.length - 1} earlier version${v.length === 2 ? "" : "s"}; the oldest shown is from ${String(v[v.length - 1].when).replace(/\.$/, "")}.` : "There are no earlier versions yet.", site: { versions: v } };
    } catch { return { ok: false, message: "Couldn't reach the Spoken web app." }; }
  }
  try {
    if (op === "show") {
      const r = await fetch(`${APP_URL}/api/site`, { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
      return { ok: true, message: r.summary?.exists ? `The site for ${r.summary.business.name} has ${r.summary.sections.length} sections.` : "There's no site yet.", site: r.summary };
    }
    const r = await fetch(`${APP_URL}/api/op`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ op, args }), signal: AbortSignal.timeout(6000),
    });
    return (await r.json()) as Result;
  } catch {
    // Web app not reachable: apply the change to the site file directly.
    if (op === "show_options" || op === "choose_option") return { ok: false, message: "Options need the Spoken web app running. Start it with npm start." };
    const store = await import(`${PROJECT_DIR}/lib/store.mjs`);
    const ops = await import(`${PROJECT_DIR}/lib/ops.mjs`);
    try {
      if (op === "show") { const s = ops.describeSite(store.loadSite()); return { ok: true, message: "Read the site.", site: s }; }
      const { site, change } = op === "undo" ? store.undo() : op === "go_back" ? store.goBack(args) : op === "publish" ? store.publish(APP_URL) : op === "start_over" ? store.startOver() : store.commit(op, args);
      return { ok: true, message: `${change.summary} (the Spoken web app isn't running, so open it to see the change)`, site: site ? ops.describeSite(site) : { exists: false } };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }
}

// Run tool calls one at a time, in the order they arrive, so parallel calls can't reorder edits.
let queue: Promise<unknown> = Promise.resolve();
const inOrder = <T>(fn: () => Promise<T>): Promise<T> => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };

const server = new Server({ name: "spoken", version: "0.4.0" }, { capabilities: { tools: { listChanged: true } } });

let reloadTimer: ReturnType<typeof setTimeout> | undefined;
watch(fileURLToPath(new URL("./tools.mjs", import.meta.url)), () => {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(async () => {
    try {
      TOOLS = (await import(new URL(`./tools.mjs?v=${Date.now()}`, import.meta.url).href)).TOOLS;
      await server.sendToolListChanged();
    } catch { /* keep the previous list if the file is mid-edit */ }
  }, 200);
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema })),
}));

function glance(tool: { op: string; title: string }, r: Result, args: Record<string, unknown>) {
  try { return buildGlance({ op: tool.op, title: tool.title, ok: r.ok, message: r.message, site: r.site, change: r.change, args }); }
  catch { return [{ type: "header", icon: r.ok ? "check" : "x", title: (r.ok ? r.message : "Couldn't do that").slice(0, 59) || "Spoken" }]; }
}

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const tool = TOOLS.find((t) => t.name === req.params.name);
  if (!tool) return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: `Unknown tool ${req.params.name}` }) }], isError: true };
  const r = await inOrder(() => callApp(tool.op, (req.params.arguments || {}) as Record<string, unknown>));
  const body = {
    ok: r.ok,
    message: r.message,
    ...(r.site ? { site: r.site } : {}),
    // VoiceOS draws this as a card in the notch and removes it before the model reads the fields above.
    _voiceos_glance: { blocks: glance(tool, r, req.params.arguments || {}) },
  };
  return { content: [{ type: "text", text: JSON.stringify(body) }], isError: !r.ok };
});

await server.connect(new StdioServerTransport());
