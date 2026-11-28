// Live editor: listens for site changes from the server and redraws the preview instantly.
import { renderBody, SITE_CSS, FONTS_URL, THEMES, activateAnimations, wireForms, wireShop, wireA11y, sitePages } from "/render.mjs";

const $ = (id) => document.getElementById(id);
const LIVE_ONLY = location.pathname === "/live";
document.body.classList.toggle("live-only", LIVE_ONLY);
$("fonts").href = FONTS_URL;
const style = document.createElement("style");
style.textContent = SITE_CSS;
document.head.append(style);

let site = null;
let currentPage = null; // null = home page
let device = "desktop";
let seenChange = null;
const feed = [];

const TIPS_EMPTY = ["I run a bakery in Mississauga called Rise & Crumb. Make me a website.", "Make me a website for my barbershop, Fade Street, in Toronto."];

async function op(name, args = {}) {
  const r = await fetch("/api/op", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: name, args }) }).then((r) => r.json());
  if (!r.ok) showToast(r.message, true);
  else if (["save_version", "delete_version"].includes(name)) showToast(r.message);
  return r;
}

let stopEffects = () => {};
const revealed = new Set(); // sections already revealed, so redraws don't replay scroll reveals
function draw() {
  $("empty").style.display = site ? "none" : "";
  stopEffects();
  if (site && currentPage && !sitePages(site).some((p) => p.slug === currentPage)) currentPage = null;
  $("siteMount").innerHTML = site ? renderBody(site, new URLSearchParams(location.search).get("lang"), currentPage) : "";
  drawPageTabs();
  const root = $("siteMount").firstElementChild;
  if (root) root.classList.toggle("narrow", device === "phone");
  stopEffects = activateAnimations(root, $("viewport"), revealed);
  const { top, more } = suggestions();
  $("tips").innerHTML = top.map((t) => `<div class="tip">“${t}”</div>`).join("");
  $("moreTips").innerHTML = more.map((t) => `<div class="tip">“${t}”</div>`).join("");
  wireForms(root);
  wireA11y(root);
  if (root) {
    wireShop(root, site.published?.slug || slug(site.business.name));
    // In the editor, open checkout in a new tab so the editor stays put.
    root.querySelector(".cart-bar")?.addEventListener("click", (e) => { const a = e.target.closest(".cart-go"); if (a) { e.preventDefault(); window.open(a.href, "_blank"); } });
  }
  $("themes").innerHTML = Object.entries(THEMES).map(([k, t]) =>
    `<button class="swatch ${site?.theme === k ? "on" : ""}" data-theme="${k}" title="${t.label}" style="--a:${t.accent};--b:${t.bg};--c:${t.text}"><span></span>${t.label}</button>`).join("");
  const pub = site?.published;
  $("pubCard").classList.toggle("hidden", !pub);
  if (pub) {
    const stale = (site.version || 0) > (pub.version || 0);
    $("pubState").textContent = stale ? "Live on the web · newer edits not published yet — say “publish it”" : "Live on the web";
    $("pubState").classList.toggle("stale", stale);
    $("pubLink").href = pub.url;
    $("pubLink").textContent = pub.url.replace(/^https?:\/\//, "");
    if ($("qr").dataset.url !== pub.url && window.QRCode) {
      $("qr").innerHTML = "";
      new QRCode($("qr"), { text: pub.url, width: 132, height: 132, colorDark: "#0b0b10", colorLight: "#ffffff" });
      $("qr").dataset.url = pub.url;
    }
  }
}

// "Try saying": the next three things this site doesn't have yet; the rest go under "More ideas".
function suggestions() {
  if (!site) return { top: TIPS_EMPTY, more: [] };
  const has = (t) => site.sections.some((x) => x.type === t);
  const hero = site.sections.find((x) => x.type === "hero");
  const all = [
    [!has("menu"), "Add our menu"],
    [!has("map"), "Add Google Maps — we're at 100 City Centre Drive"],
    [!has("form"), "Add a contact form"],
    [!has("call"), "Add a button so people can call us"],
    [!hero?.scene, "Put cars driving across the header"],
    [!site.animation || site.animation === "none", "Make the site feel more alive"],
    [!hero?.video, "Use the newest video in my Downloads as the header"],
    [!has("shop"), "Add a product: sourdough loaf, $9, baked every morning"],
    [!has("gallery"), "Add a photo gallery"],
    [!has("hours"), "Add our opening hours"],
    [!has("testimonials"), "Add some customer reviews"],
    [!site.colors, "Make it navy with gold buttons"],
    [!site.published, "Publish it"],
  ].filter(([c]) => c).map(([, t]) => t);
  return { top: all.slice(0, 3), more: [...all.slice(3), "Save this version as Version A", "Go back to v1", "Any new orders?", "Do I have any new messages?", "Undo that", "Start over"] };
}

const slug = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";

function announce(change) {
  if (!change) { if (seenChange === null) seenChange = ""; return; } // opened on an empty site: the first change should show
  if (change.at === seenChange) return;
  const first = seenChange === null;
  seenChange = change.at;
  if (first) return; // don't replay the last change on page load
  feed.unshift({ text: change.summary, at: new Date(change.at) });
  drawFeed();
  showToast(change.summary);
  scrollToChange(change);
}
function drawFeed() {
  $("feed").innerHTML = feed.slice(0, 12).map((f, i) =>
    `<li class="${i === 0 ? "new" : ""}"><span class="ic">${i === 0 ? "●" : "○"}</span><span>${escapeHtml(f.text)}</span><time>${f.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></li>`).join("");
}
function scrollToChange(change) {
  const el = change.sectionId && document.querySelector(`[data-section="${CSS.escape(change.sectionId)}"]`);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: change.op === "create_site" ? "start" : "center" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  } else if (change.op === "create_site") $("viewport").scrollTo({ top: 0, behavior: "smooth" });
}

// ---- Build animations: how each voice change appears on screen ----
const sectionEl = (id) => id && document.querySelector(`[data-section="${CSS.escape(id)}"]`);
function typewrite(el, ms = 650) {
  const full = el?.textContent;
  if (!full) return;
  el.textContent = "";
  el.classList.add("typing");
  const step = Math.max(10, ms / full.length);
  let i = 0;
  const t = setInterval(() => {
    i += Math.max(1, Math.round(full.length / (ms / step)));
    el.textContent = full.slice(0, i);
    if (i >= full.length) { clearInterval(t); el.textContent = full; el.classList.remove("typing"); }
  }, step);
}
function animateChange(change, prev) {
  const el = sectionEl(change.sectionId);
  const before = prev?.sections?.find((x) => x.id === change.sectionId);
  const now = site?.sections?.find((x) => x.id === change.sectionId);
  switch (change.op) {
    case "create_site":
      if (el) { el.classList.add("enter"); typewrite(el.querySelector("h1"), 700); setTimeout(() => typewrite(el.querySelector(".lead"), 600), 500); }
      break;
    case "add_section":
      if (el) { el.classList.add("enter"); typewrite(el.querySelector("h2, .s-announcement p"), 500); }
      break;
    case "edit_section": case "update_business":
      if (!el || !now) break;
      if (before?.heading !== now.heading) typewrite(el.querySelector("h1, h2"));
      if (before?.subheading !== now.subheading) typewrite(el.querySelector(".lead, .sub"));
      if (before?.body !== now.body) el.querySelectorAll(".body p, .contact-card .sub").forEach((p) => typewrite(p, 900));
      if (before?.text !== now.text) typewrite(el.querySelector(".s-announcement p"));
      if (before?.button !== now.button) el.querySelectorAll(".btn").forEach((b) => b.classList.add("pop"));
      break;
    case "set_items": case "edit_item": case "adjust_prices":
      if (el) el.classList.add("enter-items");
      break;
    case "set_image":
      if (el) el.classList.add("photo-in");
      break;
    case "add_product": case "edit_product": {
      const card = change.productId && document.querySelector(`.product[data-product="${CSS.escape(change.productId)}"]`);
      if (card) { card.scrollIntoView({ behavior: "smooth", block: "center" }); card.classList.add("product-in"); }
      else if (el) el.classList.add("enter-items");
      break;
    }
    case "set_video":
      if (el) el.classList.add(el.id === "hero" ? "photo-in" : "enter");
      break;
    case "set_scene":
      el?.querySelector(".scene")?.classList.add("scene-in");
      if (el?.dataset.label === "Animated scene") el.classList.add("enter");
      break;
    case "set_animation":
      revealed.clear(); stopEffects(); stopEffects = activateAnimations($("siteMount").firstElementChild, $("viewport"), revealed);
      $("viewport").scrollTo({ top: 0, behavior: "smooth" });
      break;
    case "publish":
      celebrate();
      break;
  }
}

// Publish: confetti, then a big QR code for the room to scan.
function celebrate() {
  const pub = site?.published;
  if (!pub || LIVE_ONLY) return;
  const box = document.createElement("div");
  box.className = "confetti";
  const colors = [getComputedStyle($("siteMount").firstElementChild || document.body).getPropertyValue("--accent") || "#8b7bff", "#8b7bff", "#ff7ab6", "#ffd166", "#3ddc97", "#4cc9f0"];
  for (let i = 0; i < 140; i++) {
    const c = document.createElement("i");
    c.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};--dx:${(Math.random() - 0.5) * 300}px;--r:${Math.random() * 720}deg;animation-delay:${Math.random() * 0.4}s;animation-duration:${1.6 + Math.random() * 1.4}s;width:${6 + Math.random() * 6}px;height:${8 + Math.random() * 10}px`;
    box.append(c);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 3500);
  $("celeName").textContent = site.business.name;
  $("celeUrl").textContent = pub.url.replace(/^https?:\/\//, "");
  $("celeUrl").href = pub.url;
  $("bigQr").innerHTML = "";
  if (window.QRCode) new QRCode($("bigQr"), { text: pub.url, width: 260, height: 260, colorDark: "#0b0b10", colorLight: "#ffffff" });
  setTimeout(() => $("celebrate").classList.add("show"), 700);
}
$("celebrate").addEventListener("click", () => $("celebrate").classList.remove("show"));
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  $("celebrate").classList.remove("show");
  if (options) op("choose_option", { choice: "none" });
});

// ---- Try options: side-by-side previews of the site; click or say one to apply it ----
let options = null;
const PREVIEW_WIDTH = 1280;
function previewSite(s) {
  const copy = structuredClone(s);
  copy.sections = copy.sections.slice(0, 3).map((x) => { delete x.video; return x; }); // the top of the page is enough to compare
  return copy;
}
function fitPreviews() {
  document.querySelectorAll(".opt-mini").forEach((m) => { m.firstElementChild.style.transform = `scale(${m.clientWidth / PREVIEW_WIDTH})`; });
}
function drawOptions() {
  $("options").classList.toggle("hidden", !options);
  if (!options) { $("optGrid").innerHTML = ""; return; }
  $("optTitle").textContent = options.title;
  $("optGrid").innerHTML = options.items.map((o) => `<button class="opt" type="button" data-n="${o.n}">
    <span class="opt-top"><span class="opt-n">${o.n}</span><span class="opt-label">${escapeHtml(o.label)}</span></span>
    <span class="opt-mini"><span class="opt-scale" style="width:${PREVIEW_WIDTH}px">${renderBody(previewSite(o.site))}</span></span></button>`).join("");
  fitPreviews();
}
window.addEventListener("resize", () => options && fitPreviews());
$("optGrid").addEventListener("click", (e) => { const b = e.target.closest(".opt"); if (b) op("choose_option", { choice: b.dataset.n }); });
$("optClose").onclick = () => op("choose_option", { choice: "none" });

let toastTimer;
function showToast(text, isError = false) {
  $("toastText").textContent = text;
  $("toast").classList.toggle("err", isError);
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 3200);
}
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---- Your photos: upload, drag onto sections ----
const PHOTO_SECTIONS = ["hero", "about", "gallery"];
async function loadUploads() { try { drawUploads((await fetch("/api/uploads").then((r) => r.json())).uploads || []); } catch { /* not the owner's computer */ } }
function drawUploads(list) {
  $("photos").innerHTML = list.slice().reverse().map((u) => u.kind === "video"
    ? `<div class="thumb vthumb" draggable="true" data-id="${u.id}" data-video="${u.url}" data-poster="${u.poster || ""}" title="${escapeHtml(u.name)}">${u.poster ? `<img src="${u.poster}" draggable="false">` : ""}<span>▶</span><button class="del" type="button" title="Remove ${escapeHtml(u.name)}" aria-label="Remove">×</button></div>`
    : `<div class="thumb" draggable="true" data-id="${u.id}" data-url="${u.url}" title="${escapeHtml(u.name)}"><img src="${u.url}" draggable="false"><button class="del" type="button" title="Remove ${escapeHtml(u.name)}" aria-label="Remove">×</button></div>`).join("");
}
// Hover a thumbnail, click × to remove it (and take it off the site if it's in use).
$("photos").addEventListener("click", async (e) => {
  const b = e.target.closest(".del");
  if (!b) return;
  e.stopPropagation();
  const t = b.closest(".thumb");
  t.classList.add("removing");
  const r = await fetch(`/api/uploads/${t.dataset.id}`, { method: "DELETE" }).then((r) => r.json());
  showToast(r.message, !r.ok);
});
const isVideo = (f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name);
async function upload(file, sectionType, productId) {
  if (!file.type.startsWith("image/") && !isVideo(file)) return showToast("Use a photo, or an MP4/MOV video.", true);
  if (isVideo(file)) showToast(`Uploading ${file.name}…`);
  $("drop").classList.add("uploading");
  const q = productId ? `?product=${encodeURIComponent(productId)}` : sectionType ? `?section=${sectionType}` : "";
  const r = await fetch(`/api/upload${q}`, { method: "POST", headers: { "content-type": file.type, "x-filename": encodeURIComponent(file.name) }, body: file }).then((r) => r.json());
  $("drop").classList.remove("uploading");
  if (!r.ok) return showToast(r.message, true);
  if (!sectionType && !productId) showToast(r.upload?.kind === "video" ? `${r.message} — say “use my video in the header”` : `${r.message} — say “put my photo in the header”`);
}
$("fileIn").onchange = (e) => [...e.target.files].forEach((f) => upload(f));
$("drop").addEventListener("dragover", (e) => { e.preventDefault(); $("drop").classList.add("over"); });
$("drop").addEventListener("dragleave", () => $("drop").classList.remove("over"));
$("drop").addEventListener("drop", (e) => { e.preventDefault(); $("drop").classList.remove("over"); [...e.dataTransfer.files].forEach((f) => upload(f)); });
$("photos").addEventListener("dragstart", (e) => {
  const t = e.target.closest?.(".thumb");
  if (!t) return;
  if (t.dataset.video) e.dataTransfer.setData("text/x-spoken-video", JSON.stringify({ video: t.dataset.video, poster: t.dataset.poster || null }));
  else e.dataTransfer.setData("text/x-spoken-photo", t.dataset.url);
});

const targetSection = (e) => {
  if (e.target.closest?.(".site .nav")) return document.querySelector('.site [data-section][id="hero"]');
  return e.target.closest?.("[data-section]") || null;
};
// Header and About take the photo where it's dropped; anywhere else it goes into the gallery (created if needed).
const dropSection = (el) => (PHOTO_SECTIONS.includes(el.id) ? el.dataset.section : "gallery");
let lastTarget = null;
const setTarget = (el) => {
  if (lastTarget && lastTarget !== el) lastTarget.classList.remove("drop-target", "to-gallery");
  if (el) el.classList.add("drop-target"), el.classList.toggle("to-gallery", !PHOTO_SECTIONS.includes(el.id));
  lastTarget = el;
};
$("viewport").addEventListener("dragover", (e) => { const el = targetSection(e); if (el) { e.preventDefault(); setTarget(el); } else setTarget(null); });
$("viewport").addEventListener("dragleave", (e) => { if (!$("viewport").contains(e.relatedTarget)) setTarget(null); });
$("viewport").addEventListener("drop", (e) => {
  const el = targetSection(e); setTarget(null);
  if (!el) return;
  e.preventDefault();
  const url = e.dataTransfer.getData("text/x-spoken-photo");
  const vid = e.dataTransfer.getData("text/x-spoken-video");
  const card = e.target.closest?.(".product");
  if (card && !vid) {
    if (url) return op("edit_product", { product: card.dataset.product, photo: url });
    const f = [...e.dataTransfer.files].find((x) => !isVideo(x));
    if (f) return upload(f, null, card.dataset.product);
  }
  const onHeader = el.id === "hero";
  if (vid) return op("set_video", { ...JSON.parse(vid), placement: onHeader ? "header" : "section" });
  if (url) return op("set_image", { section: dropSection(el), photo: url });
  const files = [...e.dataTransfer.files];
  const videos = files.filter(isVideo), photos = files.filter((f) => !isVideo(f));
  if (videos[0]) upload(videos[0], onHeader ? "hero" : "video");
  const target = dropSection(el);
  photos.slice(0, target === "gallery" ? 6 : 1).reduce((p, f) => p.then(() => upload(f, target)), Promise.resolve());
});
// Keep the browser from opening a photo dropped anywhere else.
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

// ---- Versions: saved snapshots of the site ----
function drawVersions(list) {
  const named = list.slice().reverse();
  $("versions").innerHTML = named.length ? named.map((v) => `<li class="${v.auto ? "auto" : ""}"><button class="v-open" data-v="${v.id}" title="Open this version">
    <span class="v-n">v${v.n}</span><span class="v-name">${escapeHtml(v.name)}</span><time>${new Date(v.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></button>
    <button class="v-del" data-v="${v.id}" title="Delete this version" aria-label="Delete">×</button></li>`).join("")
    : `<li class="muted small">Say “save this version as Airplane website”.</li>`;
}
fetch("/api/versions").then((r) => r.json()).then((r) => drawVersions(r.versions || [])).catch(() => {});
$("versions").addEventListener("click", (e) => {
  const open = e.target.closest(".v-open"), del = e.target.closest(".v-del");
  if (open) op("load_version", { version: open.dataset.v });
  if (del) op("delete_version", { version: del.dataset.v });
});
$("saveVersionBtn").onclick = () => {
  if (!site) return showToast("Build a site first.", true);
  const name = prompt("Name this version", site.business.name);
  if (name !== null) op("save_version", { name }).then(() => {});
};

// ---- Orders from the shop checkout, live ----
let orders = [];
const fmt = (n) => `$${Number(n).toFixed(2)}`;
function drawOrders(fresh) {
  $("ordersCard").classList.toggle("hidden", !orders.length);
  $("ordersCount").textContent = orders.length;
  $("revenue").textContent = orders.length ? fmt(orders.reduce((a, o) => a + o.total, 0)) : "";
  $("orders").innerHTML = orders.slice(0, 5).map((o, i) => `<li class="${i === 0 && fresh ? "new" : ""}"><div class="m-top"><strong>${escapeHtml(o.id)} · ${fmt(o.total)}</strong><time>${new Date(o.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></div>
    <span class="o-who">${escapeHtml(o.customer.name)} · ${o.lines.map((l) => `${l.qty}× ${escapeHtml(l.name)}`).join(", ")}</span>
    <a href="/order/${o.id}/email" target="_blank">${o.email.status === "sent" ? "✉️ Email sent" : o.email.status === "failed" ? "⚠️ Email failed — view" : "✉️ View email"}</a></li>`).join("");
}
fetch("/api/orders").then((r) => r.json()).then((r) => { orders = r.orders || []; drawOrders(false); }).catch(() => {});

// ---- Inbox: contact-form messages, live ----
let messages = [];
function drawInbox(fresh) {
  $("inboxCard").classList.toggle("hidden", !messages.length);
  $("inboxCount").textContent = messages.length;
  $("inbox").innerHTML = messages.slice(0, 6).map((m, i) => `<li class="${i === 0 && fresh ? "new" : ""}"><div class="m-top"><strong>${escapeHtml(m.name)}</strong><time>${new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></div><a href="mailto:${escapeHtml(m.email)}">${escapeHtml(m.email)}</a><p>${escapeHtml(m.message)}</p></li>`).join("");
}
fetch("/api/messages").then((r) => r.json()).then((r) => { messages = r.messages || []; drawInbox(false); }).catch(() => {});

// Live connection. Safari (and Firefox) give up for good if the server is briefly down, e.g. during an
// update, so reconnect ourselves, and also if nothing (not even the 15 s ping) arrives for 40 s.
let es, lastBeat = Date.now(), retryTimer;
function reconnectSoon() {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => { try { es?.close(); } catch {} connect(); }, 1500);
}
setInterval(() => { if (Date.now() - lastBeat > 40000) { lastBeat = Date.now(); reconnectSoon(); } }, 5000);
function connect() {
  es = new EventSource("/api/events");
  es.onopen = () => { lastBeat = Date.now(); $("dot").className = "dot on"; $("statusText").textContent = "Live · editor connected"; };
  es.onerror = () => { $("dot").className = "dot off"; $("statusText").textContent = "Reconnecting…"; if (es.readyState === EventSource.CLOSED) reconnectSoon(); };
  es.addEventListener("ping", () => { lastBeat = Date.now(); });
  es.addEventListener("version", (e) => {
    gotStream = true;
    const v = JSON.parse(e.data).version;
    if (window.__spokenVersion && window.__spokenVersion !== v) location.reload();
    window.__spokenVersion = v;
  });
  es.addEventListener("tool", (e) => lightTool(JSON.parse(e.data).op));
  es.addEventListener("versions", (e) => drawVersions(JSON.parse(e.data).versions));
  es.addEventListener("options", (e) => { options = JSON.parse(e.data).options; drawOptions(); });
  es.addEventListener("order", (e) => {
    const o = JSON.parse(e.data);
    orders.unshift(o);
    drawOrders(true);
    showToast(`🛍️ New order ${o.id} from ${o.customer.name} — ${fmt(o.total)}`);
  });
  es.addEventListener("inbox", (e) => {
    const m = JSON.parse(e.data);
    messages.unshift(m);
    drawInbox(true);
    showToast(`📨 New message from ${m.name}`);
  });
  es.addEventListener("uploads", (e) => drawUploads(JSON.parse(e.data).uploads));
  es.onmessage = (e) => { gotStream = true; lastBeat = Date.now(); onUpdate(JSON.parse(e.data)); };
}

// If the live stream stays silent (some proxies, e.g. a free Cloudflare tunnel, hold it back),
// check for changes every 2 seconds instead. Only kicks in when no update has arrived.
let gotStream = false, polling = null, lastPolled = "";
setTimeout(() => {
  if (gotStream || polling) return;
  const poll = async () => {
    try {
      const r = await fetch("/api/site", { cache: "no-store" }).then((x) => x.json());
      const key = JSON.stringify(r.site);
      if (key === lastPolled) return;
      lastPolled = key;
      lastBeat = Date.now();
      $("dot").className = "dot on"; $("statusText").textContent = "Live · checking every 2 s";
      onUpdate({ site: r.site });
    } catch { /* offline for a moment */ }
  };
  poll();
  polling = setInterval(poll, 2000);
}, 2500);

function onUpdate(data) {
  {
    const { site: next, history } = data;
    drawHistory(history);
    const prev = site;
    { const c = next?.lastChange; const sec = c && next.sections.find((x) => x.id === c.sectionId); if (sec) currentPage = sec.page || null; else if (c && c.page !== undefined) currentPage = c.page || null; }
    if (!next && prev && seenChange !== null) { feed.unshift({ text: "Started over: blank canvas", at: new Date() }); site = null; draw(); drawFeed(); showToast("Started over: blank canvas"); return; }
    const change = next?.lastChange;
    const isNew = !!change && seenChange !== null && change.at !== seenChange;
    const finish = () => { if (isNew) animateChange(change, prev); announce(change); };
    site = next;
    if (isNew && change.themeChange && document.startViewTransition) document.startViewTransition(draw).updateCallbackDone.then(finish);
    else { draw(); finish(); }
  }
}

document.addEventListener("click", (e) => {
  const sw = e.target.closest(".swatch");
  if (sw && site) op("set_theme", { theme: sw.dataset.theme });
  const dv = e.target.closest("[data-device]");
  if (dv) {
    device = dv.dataset.device;
    document.querySelectorAll("[data-device]").forEach((b) => b.classList.toggle("on", b === dv));
    $("frame").classList.toggle("phone", device === "phone");
    draw();
  }
});
$("undoBtn").onclick = () => op("undo");
$("redoBtn").onclick = () => op("redo");
// ⌘Z / Ctrl+Z undo, ⇧⌘Z / Ctrl+Y redo (not while typing in a field)
document.addEventListener("keydown", (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.target.closest?.("input, textarea, [contenteditable]")) return;
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) { e.preventDefault(); op("undo"); }
  else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); op("redo"); }
});
function drawHistory(h) {
  if (!h) return;
  $("undoBtn").disabled = !h.undo; $("redoBtn").disabled = !h.redo;
  $("undoN").textContent = h.undo ? h.undo : ""; $("redoN").textContent = h.redo ? h.redo : "";
}
$("resetBtn").onclick = () => site && op("start_over");
$("publishBtn").onclick = () => site && op("publish");
connect();
loadUploads();

// ---- Pages: tabs above the preview; links between pages switch the preview instead of navigating ----
function drawPageTabs() {
  const pageList = site ? sitePages(site) : [];
  const pages = pageList.map((p) => p.slug);
  let bar = document.getElementById("pageTabs");
  if (!bar) { bar = document.createElement("div"); bar.id = "pageTabs"; bar.className = "page-tabs"; $("url").after(bar); }
  bar.innerHTML = pages.length ? [null, ...pages].map((p) => `<button data-page="${p || ""}" class="${(p || null) === currentPage ? "on" : ""}">${p ? escapeHtml(pageList.find((x) => x.slug === p).label) : "Home"}</button>`).join("") : "";
  const slugName = site ? (site.published?.slug || slug(site.business.name)) : "your-business";
  $("url").textContent = `spoken.site/${slugName}${currentPage ? `/${currentPage}` : ""}`;
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("#siteMount [data-page], #pageTabs [data-page]");
  if (!a) return;
  e.preventDefault();
  currentPage = a.dataset.page || null;
  draw();
  $("viewport").scrollTo({ top: 0 });
});

// Quiet replies toggle (demo mode)
function drawQuiet(q) { $("quietBtn").textContent = q ? "🔇 Quiet" : "🔈 Replies"; $("quietBtn").classList.toggle("on", q); }
fetch("/api/prefs").then((r) => r.json()).then((r) => drawQuiet(!!r.quiet)).catch(() => {});
$("quietBtn").onclick = async () => {
  const q = !$("quietBtn").classList.contains("on");
  const r = await fetch("/api/prefs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ quiet: q }) }).then((x) => x.json());
  drawQuiet(!!r.quiet);
  showToast(r.quiet ? "Quiet replies on: VoiceOS will just say “Done.”" : "Full replies on");
};

// ---- "What you can say": every VoiceOS tool, grouped; the one VoiceOS just used lights up ----
let toolNames = {};
fetch("/api/tools").then((r) => r.json()).then((g) => {
  $("toolCount").textContent = `${g.count} voice tools`;
  $("toolList").innerHTML = g.groups.map((grp) => `<div class="tg"><div class="tg-h">${escapeHtml(grp.category)} <span>${grp.tools.length}</span></div>${grp.tools.map((t) => {
    toolNames[t.op] = t.title;
    return `<div class="tl" data-op="${escapeHtml(t.op)}" title="${escapeHtml(t.name)}"><span class="tl-t">${escapeHtml(t.title)}</span><span class="tl-e">“${escapeHtml(t.example)}”</span></div>`;
  }).join("")}</div>`).join("");
}).catch(() => {});
let toolTimer;
function lightTool(op) {
  const els = document.querySelectorAll(`#toolList .tl[data-op="${CSS.escape(op)}"]`);
  if (!els.length) return;
  els.forEach((el) => { el.classList.remove("used"); void el.offsetWidth; el.classList.add("used"); });
  if ($("toolsPanel").open) els[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
  $("toolLast").textContent = `● ${toolNames[op] || op}`;
  $("toolLast").classList.add("on");
  clearTimeout(toolTimer);
  toolTimer = setTimeout(() => $("toolLast").classList.remove("on"), 4000);
}
