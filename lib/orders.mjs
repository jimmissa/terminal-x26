// Orders from the shop checkout, and the confirmation email (sent with Resend when RESEND_API_KEY is set).
import fs from "node:fs";
import path from "node:path";
import { DATA } from "./store.mjs";
import { OpError } from "./ops.mjs";
import { lineItems, totals, orderEmailHtml } from "../public/shop.mjs";
import { THEMES } from "../public/render.mjs";

const ORDERS = path.join(DATA, "orders.json");
const EMAILS = path.join(DATA, "emails");
fs.mkdirSync(EMAILS, { recursive: true });

const readJson = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fb; } };
const writeJson = (f, v) => { const t = `${f}.${process.pid}.tmp`; fs.writeFileSync(t, JSON.stringify(v, null, 1)); fs.renameSync(t, f); };

export const listOrders = () => readJson(ORDERS, []);
export const getOrder = (id) => listOrders().find((o) => o.id === id) || null;
export const emailHtmlFor = (id) => { try { return fs.readFileSync(path.join(EMAILS, `${path.basename(id)}.html`), "utf8"); } catch { return null; } };

export async function createOrder(site, body) {
  const lines = lineItems(site, body.items);
  if (!lines.length) throw new OpError("Your cart is empty.");
  const name = String(body.name || "").trim().slice(0, 80);
  const email = String(body.email || "").trim().slice(0, 120);
  if (!name) throw new OpError("Please enter your name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new OpError("Please enter a valid email.");
  const fulfilment = body.fulfilment === "delivery" ? "delivery" : "pickup";
  const address = fulfilment === "delivery" ? String(body.address || "").trim().slice(0, 200) : "";
  if (fulfilment === "delivery" && !address) throw new OpError("Please enter a delivery address.");
  // Test mode: only the card brand and last 4 digits ever reach the server.
  const card = { brand: String(body.card?.brand || "Card").slice(0, 20), last4: String(body.card?.last4 || "").replace(/\D/g, "").slice(-4) };
  const all = listOrders();
  const t = totals(lines); // prices come from the site, never from the browser
  const order = {
    id: `SP-${1001 + all.length}`, site: site.business.name, at: new Date().toISOString(),
    customer: { name, email }, fulfilment, address, card, lines, ...t, email: { status: "pending" },
  };
  const accent = site.colors?.accent || THEMES[site.theme]?.accent || "#c2410c";
  const html = orderEmailHtml(site, order, accent);
  fs.writeFileSync(path.join(EMAILS, `${order.id}.html`), html);
  order.email = await sendEmail({ to: email, subject: `Your ${site.business.name} order ${order.id} is confirmed`, html, fromName: site.business.name });
  all.push(order);
  writeJson(ORDERS, all);
  return order;
}

async function sendEmail({ to, subject, html, fromName }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { status: "preview", note: "No RESEND_API_KEY set; email saved as a preview." };
  const from = process.env.RESEND_FROM || `${fromName.replace(/[<>"]/g, "")} <onboarding@resend.dev>`;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html }), signal: AbortSignal.timeout(10000),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return { status: "sent", id: j.id };
    return { status: "failed", note: j.message || `Resend returned ${r.status}` };
  } catch (e) {
    return { status: "failed", note: e.message };
  }
}
