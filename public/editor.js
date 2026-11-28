// Live editor: listens for site changes from the server and redraws the preview instantly.
import { renderBody, SITE_CSS, FONTS_URL, THEMES } from "/render.mjs";

const $ = (id) => document.getElementById(id);
const LIVE_ONLY = location.pathname === "/live";
document.body.classList.toggle("live-only", LIVE_ONLY);
$("fonts").href = FONTS_URL;
const style = document.createElement("style");
style.textContent = SITE_CSS;
document.head.append(style);

let site = null;
let device = "desktop";
let seenChange = null;
const feed = [];

const TIPS_EMPTY = ["I run a bakery in Mississauga called Rise & Crumb. Make me a website.", "Make me a website for my barbershop, Fade Street, in Toronto."];
const TIPS = ["Add Google Maps — we're at 100 City Centre Drive", "Add a button so people can call us", "Add our menu", "Add our opening hours", "Add a photo gallery", "Make it navy with gold buttons", "Add a banner saying we're closed Monday", "Undo that", "Publish it"];

async function op(name, args = {}) {
  const r = await fetch("/api/op", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: name, args }) }).then((r) => r.json());
  if (!r.ok) showToast(r.message, true);
}

function draw() {
  $("empty").style.display = site ? "none" : "";
  $("siteMount").innerHTML = site ? renderBody(site) : "";
  const root = $("siteMount").firstElementChild;
  if (root) root.classList.toggle("narrow", device === "phone");
  $("url").textContent = site ? `spoken.site/${(site.published?.slug) || slug(site.business.name)}` : "spoken.site/your-business";
  $("tips").innerHTML = (site ? TIPS : TIPS_EMPTY).map((t) => `<div class="tip">“${t}”</div>`).join("");
  $("themes").innerHTML = Object.entries(THEMES).map(([k, t]) =>
    `<button class="swatch ${site?.theme === k ? "on" : ""}" data-theme="${k}" title="${t.label}" style="--a:${t.accent};--b:${t.bg};--c:${t.text}"><span></span>${t.label}</button>`).join("");
  const pub = site?.published;
  $("pubCard").classList.toggle("hidden", !pub);
  if (pub) {
    $("pubLink").href = pub.url;
    $("pubLink").textContent = pub.url.replace(/^https?:\/\//, "");
    if ($("qr").dataset.url !== pub.url && window.QRCode) {
      $("qr").innerHTML = "";
      new QRCode($("qr"), { text: pub.url, width: 132, height: 132, colorDark: "#0b0b10", colorLight: "#ffffff" });
      $("qr").dataset.url = pub.url;
    }
  }
}

const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function announce(change) {
  if (!change || change.at === seenChange) return;
  const first = seenChange === null;
  seenChange = change.at;
  if (first) return; // don't replay the last change on page load
  feed.unshift({ text: change.summary, at: new Date(change.at) });
  $("feed").innerHTML = feed.slice(0, 12).map((f, i) =>
    `<li class="${i === 0 ? "new" : ""}"><span class="ic">${i === 0 ? "●" : "○"}</span><span>${escapeHtml(f.text)}</span><time>${f.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></li>`).join("");
  showToast(change.summary);
  const el = change.sectionId && document.querySelector(`[data-section="${CSS.escape(change.sectionId)}"]`);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: change.op === "create_site" ? "start" : "center" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  } else if (change.op === "create_site") $("viewport").scrollTo({ top: 0, behavior: "smooth" });
}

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
async function loadUploads() { drawUploads((await fetch("/api/uploads").then((r) => r.json())).uploads); }
function drawUploads(list) {
  $("photos").innerHTML = list.slice().reverse().map((u) => `<img src="${u.url}" title="${escapeHtml(u.name)}" draggable="true" data-url="${u.url}">`).join("");
}
async function upload(file, sectionType) {
  if (!file.type.startsWith("image/")) return showToast("That isn't an image.", true);
  $("drop").classList.add("uploading");
  const q = sectionType ? `?section=${sectionType}` : "";
  const r = await fetch(`/api/upload${q}`, { method: "POST", headers: { "content-type": file.type, "x-filename": encodeURIComponent(file.name) }, body: file }).then((r) => r.json());
  $("drop").classList.remove("uploading");
  if (!r.ok) return showToast(r.message, true);
  if (!sectionType) showToast(`${r.message} — say “put my photo in the header”`);
}
$("fileIn").onchange = (e) => [...e.target.files].forEach((f) => upload(f));
$("drop").addEventListener("dragover", (e) => { e.preventDefault(); $("drop").classList.add("over"); });
$("drop").addEventListener("dragleave", () => $("drop").classList.remove("over"));
$("drop").addEventListener("drop", (e) => { e.preventDefault(); $("drop").classList.remove("over"); [...e.dataTransfer.files].forEach((f) => upload(f)); });
$("photos").addEventListener("dragstart", (e) => { if (e.target.dataset.url) e.dataTransfer.setData("text/x-spoken-photo", e.target.dataset.url); });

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
  const target = dropSection(el);
  if (url) op("set_image", { section: target, photo: url });
  else [...e.dataTransfer.files].slice(0, target === "gallery" ? 6 : 1).reduce((p, f) => p.then(() => upload(f, target)), Promise.resolve());
});
// Keep the browser from opening a photo dropped anywhere else.
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

function connect() {
  const es = new EventSource("/api/events");
  es.onopen = () => { $("dot").className = "dot on"; $("statusText").textContent = "Live · listening for VoiceOS"; };
  es.onerror = () => { $("dot").className = "dot off"; $("statusText").textContent = "Reconnecting…"; };
  es.addEventListener("version", (e) => {
    const v = JSON.parse(e.data).version;
    if (window.__spokenVersion && window.__spokenVersion !== v) location.reload();
    window.__spokenVersion = v;
  });
  es.addEventListener("uploads", (e) => drawUploads(JSON.parse(e.data).uploads));
  es.onmessage = (e) => {
    const { site: next } = JSON.parse(e.data);
    site = next;
    draw();
    announce(site?.lastChange);
  };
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
$("resetBtn").onclick = () => site && op("start_over");
$("publishBtn").onclick = () => site && op("publish");
connect();
loadUploads();
