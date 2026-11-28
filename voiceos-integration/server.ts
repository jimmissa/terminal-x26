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

// The tool list reloads itself when tools.mjs changes, and VoiceOS is told to re-read it,
// so new tools work without reconnecting the integration.
let TOOLS = INITIAL_TOOLS;

const APP_URL = (process.env.SPOKEN_URL || "http://localhost:4426").replace(/\/$/, "");
const PROJECT_DIR = process.env.SPOKEN_DIR || "/Users/jimmyissa/Documents/terminal-x26";

type Result = { ok: boolean; message: string; site?: unknown; change?: unknown };

// Photos live on the owner's Mac, where this tool server runs. It finds the file and uploads it to the
// Spoken web app, which may be on another machine. The web app itself never reads the owner's disk.
const IMG = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i;
const FOLDERS: Record<string, string> = { downloads: "Downloads", desktop: "Desktop", pictures: "Pictures" };
function findPhotoFile(args: Record<string, unknown>): string {
  const home = homedir();
  if (args.path) {
    const p = String(args.path).replace(/^~(?=\/)/, home);
    if (!existsSync(p)) throw new Error(`I couldn't find ${p}.`);
    if (!IMG.test(p)) throw new Error("That file isn't a photo. Use a JPG, PNG, WebP or iPhone HEIC.");
    return p;
  }
  const dir = join(home, FOLDERS[String(args.folder || "downloads").toLowerCase()] || "Downloads");
  const want = String(args.name || "").toLowerCase();
  const files = readdirSync(dir).filter((f) => IMG.test(f) && (!want || f.toLowerCase().includes(want)))
    .map((f) => ({ f: join(dir, f), t: statSync(join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
  if (!files.length) throw new Error(`No ${want ? `photos matching “${want}”` : "photos"} in your ${basename(dir)} folder.`);
  return files[0].f;
}
async function uploadPhotoFile(args: Record<string, unknown>): Promise<Result> {
  let file: string;
  try { file = findPhotoFile(args); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const section = String(args.section || "header");
  try {
    const r = await fetch(`${APP_URL}/api/upload?section=${encodeURIComponent(section)}`, {
      method: "POST", headers: { "x-filename": encodeURIComponent(basename(file)) }, body: readFileSync(file), signal: AbortSignal.timeout(30000),
    }).then((r) => r.json());
    return r.ok ? { ok: true, message: `${r.message} (${basename(file)})` } : { ok: false, message: r.message };
  } catch {
    return { ok: false, message: "Couldn't reach the Spoken web app to upload the photo." };
  }
}

async function callApp(op: string, args: Record<string, unknown>): Promise<Result> {
  if (op === "photo_file") return uploadPhotoFile(args);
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
    const store = await import(`${PROJECT_DIR}/lib/store.mjs`);
    const ops = await import(`${PROJECT_DIR}/lib/ops.mjs`);
    try {
      if (op === "show") { const s = ops.describeSite(store.loadSite()); return { ok: true, message: "Read the site.", site: s }; }
      const { site, change } = op === "undo" ? store.undo() : op === "publish" ? store.publish(APP_URL) : op === "start_over" ? store.startOver() : store.commit(op, args);
      return { ok: true, message: `${change.summary} (the Spoken web app isn't running, so open it to see the change)`, site: site ? ops.describeSite(site) : { exists: false } };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }
}

// Run tool calls one at a time, in the order they arrive, so parallel calls can't reorder edits.
let queue: Promise<unknown> = Promise.resolve();
const inOrder = <T>(fn: () => Promise<T>): Promise<T> => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };

const server = new Server({ name: "spoken", version: "0.3.0" }, { capabilities: { tools: { listChanged: true } } });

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

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const tool = TOOLS.find((t) => t.name === req.params.name);
  if (!tool) return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: `Unknown tool ${req.params.name}` }) }], isError: true };
  const r = await inOrder(() => callApp(tool.op, (req.params.arguments || {}) as Record<string, unknown>));
  const body = {
    ok: r.ok,
    message: r.message,
    ...(r.site ? { site: r.site } : {}),
    // VoiceOS draws this as a card in the notch; the model reads the fields above.
    _voiceos_glance: { blocks: [{ type: "header", title: r.ok ? r.message.slice(0, 80) : "Couldn't do that", icon: r.ok ? "globe" : "alert" }] },
  };
  return { content: [{ type: "text", text: JSON.stringify(body) }], isError: !r.ok };
});

await server.connect(new StdioServerTransport());
