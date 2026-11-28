// Visitor voice assistant: answers a visitor's question ("are you open Sunday?") from the site's own data.
// With Claude credentials (ANTHROPIC_API_KEY) and the SDK installed, Claude writes the answer.
// Otherwise, or if Claude is slow or fails, a rule-based answerer handles the common questions.

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY_NAMES = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
const MODEL = "claude-opus-5-5";
const CLAUDE_TIMEOUT_MS = 6000;

const money = (n) => `$${Number(n).toFixed(2).replace(/\.00$/, "")}`;
const list = (xs) => xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
const norm = (s) => String(s || "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9$.\s]/g, " ").replace(/\s+/g, " ").trim();
// Singular/plural forms of a word, so "cookies" matches "cookie", "berries" matches "berry", "loaves" matches "loaf".
const forms = (w) => [w, w.replace(/s$/, ""), w.replace(/es$/, ""), w.replace(/ies$/, "y"), w.replace(/ves$/, "f")];

// Everything a visitor can ask about, pulled out of the site.
export function siteFacts(site) {
  const b = site.business;
  const items = site.sections.filter((s) => s.type === "menu").flatMap((s) => s.items || [])
    .filter((i) => i.name).map((i) => ({ name: i.name, price: i.price || "", description: i.description || "" }));
  const products = site.sections.filter((s) => s.type === "shop").flatMap((s) => s.products || [])
    .map((p) => ({ name: p.name, price: money(p.price), description: p.description || "", buyOnline: true }));
  const about = site.sections.find((s) => s.type === "about");
  const has = (t) => site.sections.some((s) => s.type === t);
  return {
    name: b.name, type: b.type, city: b.city || "", address: b.address || "", phone: b.phone || "", email: b.email || "",
    tagline: b.tagline || "", about: about?.body || "", hours: b.hours || {},
    items, products, hasForm: has("form"), hasShop: has("shop"),
  };
}

// ---- Hours: "8am – 6pm" -> minutes since midnight ----
function toMinutes(t, fallbackPm) {
  const m = String(t).trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/);
  if (!m) return /noon/.test(t) ? 720 : /midnight/.test(t) ? 1440 : null;
  let h = Number(m[1]) % 12;
  const pm = m[3] ? m[3].startsWith("p") : fallbackPm;
  if (pm) h += 12;
  return h * 60 + Number(m[2] || 0);
}
export function parseRange(str) {
  const parts = String(str || "").split(/\s*(?:–|—|-|to)\s*/i);
  if (parts.length !== 2) return null;
  const end = toMinutes(parts[1], true);
  let start = toMinutes(parts[0], false);
  if (start == null || end == null) return null;
  return [start, end <= start ? end + 1440 : end];
}
const isClosed = (v) => !v || /clos/i.test(v);

function dayFromQuestion(q, todayIdx) {
  if (/\btomorrow\b/.test(q)) return { key: DAY_KEYS[(todayIdx + 1) % 7], word: "tomorrow" };
  for (const k of DAY_KEYS) if (new RegExp(`\\b${DAY_NAMES[k].toLowerCase()}s?\\b|\\b${k}\\b`).test(q)) return { key: k, word: `on ${DAY_NAMES[k]}` };
  if (/\bweekends?\b|saturday and sunday/.test(q)) return { key: "weekend" };
  if (/\btoday\b|\btonight\b|\bthis (morning|afternoon|evening)\b/.test(q)) return { key: DAY_KEYS[todayIdx], word: "today" };
  return null;
}

function answerHours(f, q, clock) {
  const todayIdx = clock.day; // 0 = Monday
  const when = dayFromQuestion(q, todayIdx);
  const set = DAY_KEYS.filter((k) => f.hours[k]);
  if (!set.length) return null;
  if (when?.key === "weekend") {
    const [sa, su] = [f.hours.sat, f.hours.sun];
    if (isClosed(sa) && isClosed(su)) return "We're closed on weekends.";
    return `On weekends: Saturday ${isClosed(sa) ? "closed" : sa}, Sunday ${isClosed(su) ? "closed" : su}.`;
  }
  const askingNow = /\b(right )?now\b|\bstill open\b|\bcurrently\b|\bopen yet\b/.test(q) || (!when && /\bare you open\b/.test(q));
  if (askingNow && !when) {
    const v = f.hours[DAY_KEYS[todayIdx]];
    const r = !isClosed(v) && parseRange(v);
    if (isClosed(v)) return `We're closed today. ${nextOpen(f, todayIdx)}`;
    if (r && clock.minutes >= r[0] && clock.minutes < r[1]) return `Yes, we're open now until ${v.split(/\s*(?:–|—|-|to)\s*/i)[1]}.`;
    if (r && clock.minutes < r[0]) return `Not yet. We open today at ${v.split(/\s*(?:–|—|-|to)\s*/i)[0]}.`;
    if (r) return `We're closed for the day. ${nextOpen(f, todayIdx)}`;
    return `Today we're open ${v}.`;
  }
  if (when) {
    const v = f.hours[when.key];
    if (isClosed(v)) return `We're closed ${when.word}. ${nextOpen(f, DAY_KEYS.indexOf(when.key))}`;
    if (/\bclose\b|\bclosing\b|\buntil\b|\bhow late\b/.test(q)) return `We close at ${v.split(/\s*(?:–|—|-|to)\s*/i)[1] || v} ${when.word}.`;
    return `Yes, we're open ${when.word}, ${v}.`;
  }
  // General "what are your hours?": group days with the same hours.
  const groups = [];
  for (const k of DAY_KEYS) {
    const v = isClosed(f.hours[k]) ? "closed" : f.hours[k];
    const last = groups[groups.length - 1];
    if (last && last.v === v) last.to = k; else groups.push({ from: k, to: k, v });
  }
  return groups.map((g) => `${g.from === g.to ? DAY_NAMES[g.from] : `${DAY_NAMES[g.from]} to ${DAY_NAMES[g.to]}`} ${g.v}`).join(", ") + ".";
}
function nextOpen(f, fromIdx) {
  for (let i = 1; i <= 7; i++) {
    const k = DAY_KEYS[(fromIdx + i) % 7];
    if (!isClosed(f.hours[k])) return `We're open again ${DAY_NAMES[k]}, ${f.hours[k]}.`;
  }
  return "";
}

// ---- Menu items and shop products ----
function findItems(f, q) {
  const words = new Set(norm(q).split(" ").filter((w) => w.length > 2).flatMap(forms));
  const all = [...f.products, ...f.items]; // products first: they can be bought online
  const scored = all.map((it) => {
    const nameWords = norm(it.name).split(" ").filter((w) => w.length > 2);
    const hits = nameWords.filter((w) => forms(w).some((x) => words.has(x))).length;
    return { it, hits, full: hits && hits === nameWords.length };
  }).filter((x) => x.hits).sort((a, b) => b.full - a.full || b.hits - a.hits);
  if (!scored.length) return [];
  const best = scored[0].hits;
  const seen = new Set(); // the same thing can be on the menu and in the shop
  return scored.filter((x) => x.hits === best).map((x) => x.it)
    .filter((it) => !seen.has(it.name.toLowerCase()) && seen.add(it.name.toLowerCase())).slice(0, 3);
}
const priceLine = (it) => it.price ? `${it.name} is ${/^\$/.test(it.price) ? it.price : `$${it.price}`}` : `We have ${it.name}`;

// ---- The rule-based answerer ----
export function answerWithRules(site, question, clock = nowClock()) {
  const f = siteFacts(site);
  const q = norm(question);
  const fallback = () => ({ answer: `I'm not sure about that. ${f.phone ? `You can call us at ${f.phone}` : f.email ? `You can email us at ${f.email}` : "You can reach us"}${f.hasForm ? ", or send us a message with the contact form." : "."}`, answered: false });
  if (!q) return { answer: "Sorry, I didn't catch that. Could you ask again?", answered: false };

  if (/^(hi|hello|hey|good (morning|afternoon|evening))\b/.test(q) && q.split(" ").length <= 3)
    return { answer: `Hi! Welcome to ${f.name}. Ask me about our hours, prices or where to find us.`, answered: true };
  if (/\b(thank|thanks|cheers)\b/.test(q)) return { answer: "You're welcome! Hope to see you soon.", answered: true };

  const hoursWords = /\b(open|opens|opening|close|closes|closing|closed|hours|what time|how late|until when)\b/;
  const dayWords = /\b(today|tonight|tomorrow|weekend|weekends|monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b/;
  if (hoursWords.test(q) || (dayWords.test(q) && !findItems(f, q).length)) {
    const a = answerHours(f, q, clock);
    if (a) return { answer: a, answered: true };
  }

  if (/\b(where|address|located|location|directions|find you|get there)\b/.test(q)) {
    if (f.address) return { answer: `We're at ${f.address}${f.city && !f.address.includes(f.city) ? ` in ${f.city}` : ""}.`, answered: true };
    if (f.city) return { answer: `We're in ${f.city}.${f.phone ? ` Call ${f.phone} for directions.` : ""}`, answered: true };
  }
  if (/\b(phone|number|call|ring)\b/.test(q) && f.phone) return { answer: `You can call us at ${f.phone}.`, answered: true };
  if (/\b(email|e mail)\b/.test(q) && f.email) return { answer: `Our email is ${f.email}.`, answered: true };

  const items = findItems(f, q);
  if (items.length) {
    const it = items[0];
    if (items.length > 1 && !/\b(the|a|an)\b/.test(q)) return { answer: `${items.map(priceLine).join(". ")}.`, answered: true };
    const extra = /\b(what is|whats|tell me|describe|made|like)\b/.test(q) && it.description ? ` ${it.description}.` : "";
    const buy = it.buyOnline && /\b(buy|order|get|online)\b/.test(q) ? " You can add it to your cart right here on the site." : "";
    return { answer: `${priceLine(it)}.${extra}${buy}`.replace(/\.\./g, "."), answered: true };
  }

  if (/\b(order|buy|delivery|deliver|pickup|pick up|online|shop)\b/.test(q)) {
    if (f.hasShop) return { answer: "You can order online right here: add items to your cart and check out.", answered: true };
    if (f.phone) return { answer: `To order, give us a call at ${f.phone}.`, answered: true };
  }
  // "Do you have gluten-free bread?" with no match: say we don't list it, rather than reading out the menu.
  const specific = q.match(/\b(?:do|does) (?:you|they|it) (?:have|sell|make|offer|do|carry|serve) (?:any )?(.+)$/);
  if (specific && !/^(anything|something|stuff)\b/.test(specific[1])) {
    const what = specific[1].replace(/\b(today|here|there|now)\b/g, "").trim();
    return { answer: `I don't see ${what} on our site. ${f.phone ? `Call us at ${f.phone} and we'll tell you.` : f.hasForm ? "Send us a message with the contact form and we'll let you know." : ""}`.trim(), answered: false };
  }
  if (/\b(menu|sell|offer|services|products|prices|price list|what do you|what can i|what have you)\b/.test(q)) {
    const names = [...new Map([...f.items, ...f.products].map((i) => [i.name.toLowerCase(), i.name])).values()];
    if (names.length) return { answer: `We have ${list(names.slice(0, 5))}${names.length > 5 ? ", and more on the site" : ""}.`, answered: true };
  }
  if (/\b(how much|price|cost|expensive)\b/.test(q)) return fallback();
  if (/\b(who are you|about|tell me about|what is this|what are you)\b/.test(q))
    return { answer: f.tagline ? `${f.name} is a ${f.type}${f.city ? ` in ${f.city}` : ""}. ${f.tagline}` : `${f.name} is a ${f.type}${f.city ? ` in ${f.city}` : ""}.`, answered: true };
  return fallback();
}

// The visitor's clock comes from their browser; default to the server's.
export function nowClock(d = new Date()) {
  return { day: (d.getDay() + 6) % 7, minutes: d.getHours() * 60 + d.getMinutes() };
}

// ---- Claude ----
let client = null, claudeOff = false;
async function getClient() {
  if (claudeOff) return null;
  if (client) return client;
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) { claudeOff = true; return null; }
  try {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    client = new Anthropic({ timeout: CLAUDE_TIMEOUT_MS, maxRetries: 0 });
    return client;
  } catch { claudeOff = true; return null; } // SDK not installed: rules only
}

const SYSTEM = `You answer visitors' questions out loud on a small business's website, speaking as the business ("we").
Use only the business facts you are given. Never invent prices, hours, products, policies or contact details.
Reply in one or two short, warm sentences that sound natural when read aloud: no lists, no markdown, no emoji, no URLs.
When the facts don't cover the question, say so plainly and point the visitor to the phone number, email or contact form if the facts include one.
Start your reply with [ANSWERED] when the facts answered the question, or [UNKNOWN] when they didn't. The visitor never sees this tag.`;

async function answerWithClaude(site, question, clock) {
  const c = await getClient();
  if (!c) return null;
  const facts = siteFacts(site);
  const today = DAY_NAMES[DAY_KEYS[clock.day]];
  const time = `${String(Math.floor(clock.minutes / 60)).padStart(2, "0")}:${String(clock.minutes % 60).padStart(2, "0")}`;
  try {
    const res = await c.beta.messages.create({
      model: MODEL,
      max_tokens: 1024,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [{ type: "text", text: SYSTEM }],
      messages: [{ role: "user", content: `Business facts (JSON):\n${JSON.stringify(facts)}\n\nIt is ${today}, ${time} for the visitor.\n\nVisitor's question: ${question}` }],
    });
    if (res.stop_reason === "refusal") return null;
    const text = res.content.filter((b) => b.type === "text").map((b) => b.text).join(" ").trim();
    if (!text) return null;
    const answered = !/^\[UNKNOWN\]/i.test(text);
    return { answer: text.replace(/^\[(ANSWERED|UNKNOWN)\]\s*/i, ""), answered, source: "claude" };
  } catch (e) {
    // A bad key won't fix itself: stop calling Claude until restart. Other errors fall back for this question only.
    if (e?.status === 401 || e?.status === 403) claudeOff = true;
    console.error("Assistant: Claude unavailable, using rules:", e?.status || "", e?.message || e);
    return null;
  }
}

export async function answerQuestion(site, question, clock = nowClock()) {
  const q = String(question || "").trim().slice(0, 300);
  return (await answerWithClaude(site, q, clock)) || { ...answerWithRules(site, q, clock), source: "rules" };
}
