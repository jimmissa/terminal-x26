// Shop: product cards + cart (on the site), checkout page, and order confirmation page.
// Shared by the editor (browser) and the server (published pages, checkout, confirmation).

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = (n) => `$${(Math.round(Number(n || 0) * 100) / 100).toFixed(2)}`;
export const TAX_RATE = 0.13; // Ontario HST

const img = (id, w = 900) => !id ? "" : /^(https?:|\/)/.test(id) ? id : `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

export function renderShop(s, attrs) {
  const products = s.products || [];
  return `<section ${attrs}><div class="wrap">
    <div class="head"><h2>${esc(s.heading || "Shop")}</h2>${s.subheading ? `<p class="sub">${esc(s.subheading)}</p>` : ""}</div>
    <div class="products">${products.map((p, k) => `<article class="product" data-product="${esc(p.id)}" style="--i:${k}">
      <div class="p-img">${p.image ? `<img src="${img(p.image)}" alt="${esc(p.name)}" loading="lazy">` : `<div class="p-ph">${esc((p.name || "?")[0])}</div>`}</div>
      <div class="p-body"><div class="p-top"><h3>${esc(p.name)}</h3><span class="p-price">${money(p.price)}</span></div>
      ${p.description ? `<p class="p-desc">${esc(p.description)}</p>` : ""}
      <button class="btn add-cart" type="button" data-id="${esc(p.id)}">Add to cart</button></div></article>`).join("") || `<p class="sub" style="text-align:center;grid-column:1/-1">No products yet — say “add a product”.</p>`}</div>
  </div></section>`;
}

// The floating cart; lives inside the .site root. Checkout opens the separate checkout page.
export function wireShop(root, slug, base = "", mode = "") {
  if (!root || !root.querySelector(".s-shop")) return;
  const key = `spoken-cart-${slug}`;
  let cart = {};
  try { cart = JSON.parse(localStorage.getItem(key) || "{}"); } catch { cart = {}; }
  const save = () => { try { localStorage.setItem(key, JSON.stringify(cart)); } catch { /* private mode */ } };
  const products = {};
  root.querySelectorAll(".product").forEach((el) => {
    products[el.dataset.product] = { price: Number((el.querySelector(".p-price")?.textContent || "0").replace(/[^0-9.]/g, "")), name: el.querySelector("h3")?.textContent };
  });
  for (const id of Object.keys(cart)) if (!products[id]) delete cart[id];
  let bar = root.querySelector(".cart-bar");
  if (!bar) { bar = document.createElement("div"); bar.className = "cart-bar"; root.append(bar); }
  const draw = () => {
    const ids = Object.keys(cart).filter((id) => cart[id] > 0);
    const count = ids.reduce((a, id) => a + cart[id], 0);
    const total = ids.reduce((a, id) => a + cart[id] * products[id].price, 0);
    bar.classList.toggle("show", count > 0);
    bar.innerHTML = count ? `<span class="cart-ico">🛒</span><span><strong>${count} item${count > 1 ? "s" : ""}</strong> · $${total.toFixed(2)}</span><a class="btn small cart-go" href="${base}/checkout/${slug}?items=${ids.map((id) => `${id}:${cart[id]}`).join(",")}${mode === "pub" ? "&from=pub" : ""}">Checkout →</a><button class="cart-clear" type="button" title="Empty cart">✕</button>` : "";
  };
  root.addEventListener("click", (e) => {
    const add = e.target.closest(".add-cart");
    if (add) {
      cart[add.dataset.id] = (cart[add.dataset.id] || 0) + 1; save(); draw();
      add.textContent = "Added ✓"; add.classList.add("added");
      setTimeout(() => { add.textContent = "Add to cart"; add.classList.remove("added"); }, 1200);
      bar.classList.remove("bump"); void bar.offsetWidth; bar.classList.add("bump");
    }
    if (e.target.closest(".cart-clear")) { cart = {}; save(); draw(); }
    const go = e.target.closest(".cart-go");
    if (go && window.top !== window && !go.target) { /* inside an iframe: open normally */ }
  });
  draw();
}

export const SHOP_CSS = `
.site .s-shop{background:var(--surface)}
.site .products{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px}
.site .products:has(> .product:only-child){grid-template-columns:minmax(240px,360px);justify-content:center}
.site .product{background:var(--bg);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;display:flex;flex-direction:column;transition:transform .3s,box-shadow .3s}
.site .product:hover{transform:translateY(-4px);box-shadow:0 22px 44px -24px rgba(0,0,0,.35)}
.site .p-img{aspect-ratio:4/3;overflow:hidden;background:var(--soft)}
.site .p-img img{transition:transform .6s}.site .product:hover .p-img img{transform:scale(1.06)}
.site .p-ph{width:100%;height:100%;display:grid;place-items:center;font:700 64px var(--hfont);color:var(--accent);background:linear-gradient(135deg,var(--soft),var(--bg))}
.site .p-body{padding:18px;display:flex;flex-direction:column;gap:8px;flex:1}
.site .p-top{display:flex;justify-content:space-between;gap:12px;align-items:baseline}
.site .p-top h3{margin:0;font-family:var(--hfont);font-weight:var(--hweight);font-size:20px;letter-spacing:var(--hspacing)}
.site .p-price{font-weight:700;color:var(--accent);white-space:nowrap}
.site .p-desc{color:var(--muted);font-size:15px;margin:0;flex:1}
.site .add-cart{border:0;cursor:pointer;font:inherit;font-weight:700;margin-top:6px;width:100%}
.site .add-cart.added{filter:saturate(.6)}
.site .cart-bar{position:sticky;bottom:18px;margin:0 auto;width:max-content;max-width:calc(100% - 32px);display:flex;align-items:center;gap:14px;background:var(--text);color:var(--bg);padding:10px 12px 10px 18px;border-radius:999px;box-shadow:0 20px 40px -14px rgba(0,0,0,.5);transform:translateY(140%);opacity:0;transition:transform .45s cubic-bezier(.2,1.2,.4,1),opacity .3s;z-index:7}
.site .cart-bar.show{transform:none;opacity:1}
.site .cart-bar.bump{animation:cartBump .4s}
@keyframes cartBump{40%{transform:scale(1.06)}}
.site .cart-bar .btn{background:var(--accent);color:var(--on-accent)}
.site .cart-clear{background:none;border:0;color:inherit;opacity:.6;cursor:pointer;font-size:14px}
`;

// ---------- Checkout page (separate page) ----------
export function lineItems(site, itemsParam) {
  const shop = site.sections.find((s) => s.type === "shop");
  const byId = Object.fromEntries((shop?.products || []).map((p) => [p.id, p]));
  return String(itemsParam || "").split(",").map((x) => x.split(":")).map(([id, q]) => ({ p: byId[id], qty: Math.max(1, Math.min(99, parseInt(q, 10) || 1)) })).filter((x) => x.p)
    .map(({ p, qty }) => ({ id: p.id, name: p.name, price: Number(p.price), qty, image: p.image, line: Number(p.price) * qty }));
}
export const totals = (lines) => { const subtotal = lines.reduce((a, l) => a + l.line, 0); const tax = Math.round(subtotal * TAX_RATE * 100) / 100; return { subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 }; };

const PAGE_CSS = `
body{margin:0}.site{min-height:100vh}
.co{max-width:1040px;margin:0 auto;padding:36px 24px 64px;display:grid;grid-template-columns:1.15fr 1fr;gap:36px}
.co h1{font-size:34px;margin:6px 0 22px}.co h2{font-size:20px;margin:0 0 14px}
.co .back{color:var(--muted);text-decoration:none;font-size:14px}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:22px;margin-bottom:18px}
.testmode{display:flex;gap:10px;align-items:center;background:#fff7d6;color:#6b4e00;border:1px solid #f2d27a;border-radius:12px;padding:10px 14px;font-size:14px;margin-bottom:14px}
.f{display:grid;gap:6px;margin-bottom:12px;font-size:13px;font-weight:600;color:var(--muted)}
.f input{font:inherit;font-size:16px;color:var(--text);background:var(--bg);border:1.5px solid var(--line);border-radius:calc(var(--radius)*.5);padding:12px 14px;outline:none;width:100%;box-sizing:border-box}
.f input:focus{border-color:var(--accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 18%,transparent)}
.f[hidden]{display:none}
.done p a{color:var(--accent);font-weight:600}
.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.opts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.opts label{display:flex;gap:10px;align-items:center;border:1.5px solid var(--line);border-radius:calc(var(--radius)*.5);padding:12px 14px;cursor:pointer;font-weight:600}
.opts input{accent-color:var(--accent)}
.opts label:has(input:checked){border-color:var(--accent);background:var(--soft)}
.line{display:grid;grid-template-columns:56px 1fr auto;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}
.line img,.line .ph{width:56px;height:56px;border-radius:10px;object-fit:cover;background:var(--soft)}
.line .q{color:var(--muted);font-size:14px}
.sum{display:grid;gap:8px;margin-top:14px}.sum div{display:flex;justify-content:space-between}
.sum .grand{font-size:20px;font-weight:800;border-top:1px solid var(--line);padding-top:10px}
.pay{width:100%;border:0;cursor:pointer;font:inherit;font-size:18px;font-weight:800;padding:16px;margin-top:6px}
.err{color:#b91c1c;font-size:14px;min-height:1em;margin:10px 0 0}
.secure{color:var(--muted);font-size:12.5px;text-align:center;margin-top:10px}
.done{max-width:640px;margin:0 auto;padding:56px 24px;text-align:center}
.tick{width:84px;height:84px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;font-size:44px;margin:0 auto 18px;animation:pop .5s cubic-bezier(.2,1.6,.4,1)}
.done .panel{text-align:left}
.done .oid{font-family:ui-monospace,Menlo,monospace;background:var(--soft);padding:3px 8px;border-radius:6px}
@media (max-width:820px){.co{grid-template-columns:1fr}.co .summary{order:-1}}
`;

const shell = (site, title, body, fonts, themeVars, siteCss, script = "", back = "/live") => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><link rel="stylesheet" href="${fonts}"><style>${siteCss}${PAGE_CSS}</style></head>
<body><div class="site theme-${esc(site.theme)}" style="${themeVars}">
<header class="nav"><div class="wrap nav-inner"><a class="logo" href="${esc(back)}">${esc(site.business.name)}</a><span style="color:var(--muted);font-size:14px">🔒 Secure checkout</span></div></header>
${body}</div>${script}</body></html>`;

export function renderCheckout(site, itemsParam, { fonts, themeVars, siteCss, backUrl }) {
  const lines = lineItems(site, itemsParam);
  const t = totals(lines);
  const summary = lines.map((l) => `<div class="line">${l.image ? `<img src="${img(l.image, 200)}" alt="">` : `<div class="ph"></div>`}<div><strong>${esc(l.name)}</strong><div class="q">${l.qty} × ${money(l.price)}</div></div><strong>${money(l.line)}</strong></div>`).join("");
  const body = !lines.length ? `<div class="done"><h1>Your cart is empty</h1><p><a class="btn" href="${esc(backUrl)}">Back to the shop</a></p></div>` : `
  <form class="co" id="co" novalidate>
    <div>
      <a class="back" href="${esc(backUrl)}">← Back to ${esc(site.business.name)}</a>
      <h1>Checkout</h1>
      <div class="panel"><h2>Your details</h2>
        <label class="f">Full name<input name="name" autocomplete="name" required></label>
        <label class="f">Email (we'll send your receipt here)<input name="email" type="email" autocomplete="email" required></label>
        <div class="opts"><label><input type="radio" name="fulfilment" value="pickup" checked> Pick up in store</label><label><input type="radio" name="fulfilment" value="delivery"> Delivery</label></div>
        <label class="f" id="addr" hidden>Delivery address<input name="address" autocomplete="street-address"></label>
      </div>
      <div class="panel"><h2>Payment</h2>
        <div class="testmode">🧪 <span><strong>Test mode — no real charge.</strong> Use card 4242 4242 4242 4242, any future date, any CVC.</span></div>
        <label class="f">Card number<input id="card" inputmode="numeric" autocomplete="off" placeholder="4242 4242 4242 4242" maxlength="23"></label>
        <div class="row"><label class="f">Expiry<input id="exp" placeholder="MM / YY" maxlength="7" autocomplete="off"></label><label class="f">CVC<input id="cvc" placeholder="123" maxlength="4" inputmode="numeric" autocomplete="off"></label></div>
        <button class="btn pay" type="submit">Pay ${money(t.total)}</button>
        <p class="err" id="err" role="alert"></p>
        <p class="secure">Card details never leave this page in test mode.</p>
      </div>
    </div>
    <div class="summary"><div class="panel" style="position:sticky;top:90px"><h2>Order summary</h2>${summary}
      <div class="sum"><div><span>Subtotal</span><span>${money(t.subtotal)}</span></div><div><span>HST (13%)</span><span>${money(t.tax)}</span></div><div class="grand"><span>Total</span><span>${money(t.total)}</span></div></div></div></div>
  </form>`;
  const script = lines.length ? `<script>
  const f = document.getElementById("co"), err = document.getElementById("err");
  f.fulfilment.forEach((r) => r.addEventListener("change", () => { document.getElementById("addr").hidden = f.fulfilment.value !== "delivery"; }));
  const card = document.getElementById("card"), exp = document.getElementById("exp");
  card.addEventListener("input", () => { card.value = card.value.replace(/\\D/g, "").slice(0, 19).replace(/(.{4})/g, "$1 ").trim(); });
  exp.addEventListener("input", () => { const d = exp.value.replace(/\\D/g, "").slice(0, 4); exp.value = d.length > 2 ? d.slice(0, 2) + " / " + d.slice(2) : d; });
  const TEST_CARDS = { "4242424242424242": "Visa", "5555555555554444": "Mastercard", "378282246310005": "Amex" };
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.textContent = "";
    const num = card.value.replace(/\\D/g, ""), [mm, yy] = exp.value.split("/").map((x) => parseInt(x, 10));
    if (!f.name.value.trim()) return (err.textContent = "Please enter your name.");
    if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(f.email.value)) return (err.textContent = "Please enter a valid email.");
    if (f.fulfilment.value === "delivery" && !f.address.value.trim()) return (err.textContent = "Please enter a delivery address.");
    if (!TEST_CARDS[num]) return (err.textContent = "Test mode: use card 4242 4242 4242 4242.");
    if (!(mm >= 1 && mm <= 12) || !(yy >= 0) || new Date(2000 + yy, mm) < new Date()) return (err.textContent = "Please enter a valid future expiry date.");
    if (!/^\\d{3,4}$/.test(document.getElementById("cvc").value)) return (err.textContent = "Please enter the CVC.");
    const btn = f.querySelector(".pay"); btn.disabled = true; btn.textContent = "Processing…";
    try {
      const r = await fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
        slug: ${JSON.stringify(site.published?.slug || "")} || location.pathname.split("/").pop(), items: ${JSON.stringify(itemsParam)},
        from: new URLSearchParams(location.search).get("from") || "", name: f.name.value, email: f.email.value, fulfilment: f.fulfilment.value, address: f.address.value,
        card: { brand: TEST_CARDS[num], last4: num.slice(-4) } }) }).then((r) => r.json());
      if (!r.ok) throw new Error(r.message);
      try { localStorage.removeItem("spoken-cart-" + location.pathname.split("/").pop()); } catch {}
      location.href = "/order/" + r.order.id;
    } catch (x) { err.textContent = x.message || "Payment failed. Please try again."; btn.disabled = false; btn.textContent = "Pay ${money(t.total)}"; }
  });
  </script>` : "";
  return shell(site, `Checkout · ${site.business.name}`, body, fonts, themeVars, siteCss, script, backUrl);
}

export function renderOrderPage(site, order, { fonts, themeVars, siteCss, backUrl }) {
  const rows = order.lines.map((l) => `<div class="line">${l.image ? `<img src="${img(l.image, 200)}" alt="">` : `<div class="ph"></div>`}<div><strong>${esc(l.name)}</strong><div class="q">${l.qty} × ${money(l.price)}</div></div><strong>${money(l.line)}</strong></div>`).join("");
  const emailNote = order.email.status === "sent" ? `A confirmation email is on its way to <strong>${esc(order.customer.email)}</strong>.`
    : `Your receipt for <strong>${esc(order.customer.email)}</strong> is ready — <a href="/order/${esc(order.id)}/email">view the confirmation email</a>.`;
  const body = `<div class="done"><div class="tick">✓</div><h1>Thank you, ${esc(order.customer.name.split(" ")[0])}!</h1>
    <p>Order <span class="oid">${esc(order.id)}</span> is confirmed. ${emailNote}</p>
    <div class="panel">${rows}<div class="sum"><div><span>Subtotal</span><span>${money(order.subtotal)}</span></div><div><span>HST (13%)</span><span>${money(order.tax)}</span></div><div class="grand"><span>Paid</span><span>${money(order.total)}</span></div></div>
    <p style="color:var(--muted);font-size:14px;margin:14px 0 0">${esc(order.card.brand)} ending in ${esc(order.card.last4)} (test mode) · ${order.fulfilment === "delivery" ? `Delivery to ${esc(order.address)}` : "Pick up in store"}</p></div>
    <p><a class="btn" href="${esc(backUrl)}">Back to ${esc(site.business.name)}</a></p></div>`;
  return shell(site, `Order ${order.id} · ${site.business.name}`, body, fonts, themeVars, siteCss, "", backUrl);
}

// Email (inline styles: email clients ignore <style> and CSS variables).
export function orderEmailHtml(site, order, accent = "#c2410c") {
  const b = site.business;
  const rows = order.lines.map((l) => `<tr><td style="padding:10px 0;border-bottom:1px solid #eee">${esc(l.name)} <span style="color:#888">× ${l.qty}</span></td><td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right">${money(l.line)}</td></tr>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#f4f4f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1a1f">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f6;padding:32px 12px"><tr><td align="center">
  <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
    <tr><td style="background:${accent};color:${(() => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(String(accent).slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? "#111" : "#fff"; })()};padding:28px 32px"><div style="font-size:14px;opacity:.85">${esc(b.name)}</div><div style="font-size:26px;font-weight:800;margin-top:6px">Order confirmed ✓</div></td></tr>
    <tr><td style="padding:28px 32px">
      <p style="margin:0 0 14px;font-size:16px">Hi ${esc(order.customer.name.split(" ")[0])}, thanks for your order! Here's your receipt.</p>
      <p style="margin:0 0 18px;color:#666;font-size:14px">Order <strong>${esc(order.id)}</strong> · ${new Date(order.at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })}</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="font-size:15px">${rows}
        <tr><td style="padding:10px 0;color:#666">Subtotal</td><td style="padding:10px 0;text-align:right;color:#666">${money(order.subtotal)}</td></tr>
        <tr><td style="padding:0 0 10px;color:#666">HST (13%)</td><td style="padding:0 0 10px;text-align:right;color:#666">${money(order.tax)}</td></tr>
        <tr><td style="padding:12px 0;border-top:2px solid #1a1a1f;font-weight:800;font-size:18px">Total paid</td><td style="padding:12px 0;border-top:2px solid #1a1a1f;text-align:right;font-weight:800;font-size:18px">${money(order.total)}</td></tr>
      </table>
      <p style="margin:18px 0 0;font-size:14px;color:#444">${order.fulfilment === "delivery" ? `🚚 Delivering to ${esc(order.address)}` : `🏪 Ready for pickup${b.address ? ` at ${esc(b.address)}` : ""}`}</p>
      <p style="margin:6px 0 0;font-size:13px;color:#888">Paid with ${esc(order.card.brand)} ending in ${esc(order.card.last4)} (test mode — no real charge).</p>
    </td></tr>
    <tr><td style="padding:18px 32px;background:#fafafa;color:#888;font-size:12px">${esc(b.name)}${b.phone ? ` · ${esc(b.phone)}` : ""}${b.email ? ` · ${esc(b.email)}` : ""} · Built by voice with Spoken</td></tr>
  </table></td></tr></table></body></html>`;
}
