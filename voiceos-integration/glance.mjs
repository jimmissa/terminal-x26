// Result cards VoiceOS draws in the notch after each Spoken tool call (the `_voiceos_glance` key).
// Format: docs.voiceos.com/integrations/reference/glance-blocks.md. VoiceOS drops (does not shorten) any block
// that breaks a limit or uses an icon outside its list, so every string is trimmed to its cap here.
// Everything on a card is also in the tool's JSON, because VoiceOS's AI speaks from the JSON, not the card.

export const GLYPHS = new Set("calendar clock timer bed car mail message music sun moon cloud rain star folder file globe pin phone person heart bolt check x mic note list battery chart dollar home wifi coffee plane sparkle".split(" "));

const cut = (s, n) => {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  const head = t.slice(0, n - 1);
  const sp = head.lastIndexOf(" ");
  return (sp > n * 0.6 ? head.slice(0, sp) : head).replace(/[\s,;:.–—-]+$/, "") + "…";
};
const icon = (g) => (GLYPHS.has(g) ? g : "globe");
const header = (g, title, trailing) => ({ type: "header", icon: icon(g), title: cut(title, 60) || "Spoken", ...(trailing ? { trailing: cut(trailing, 40) } : {}) });
const row = (title, subtitle, trailing, g) => ({ title: cut(title, 60) || "—", ...(subtitle ? { subtitle: cut(subtitle, 72) } : {}), ...(trailing ? { trailing: cut(trailing, 24) } : {}), ...(g ? { icon: icon(g) } : {}) });
const list = (rows, head) => ({ type: "list", ...(head ? { header: cut(head, 60) } : {}), rows: rows.slice(0, 6) });
const stat = (label, value, delta, tone) => ({ label: cut(label, 48), value: cut(value, 20), ...(delta ? { delta: cut(delta, 12) } : {}), ...(tone ? { tone } : {}) });
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const ago = (iso) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!isFinite(m)) return "";
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
};

// Which glyph suits each kind of edit.
const OP_ICON = { describe_photo: "file", set_accessibility: "heart", create_site: "sparkle", start_over: "x", add_section: "list", remove_section: "x", edit_section: "note", set_items: "list", edit_item: "note", adjust_prices: "dollar", set_theme: "sparkle", set_colors: "sparkle", set_animation: "bolt", set_scene: "plane", move_section: "list", set_image: "file", photo_file: "file", video_file: "file", set_video: "file", add_product: "dollar", edit_product: "dollar", update_business: "home", set_hours: "clock", undo: "clock", go_back: "clock", publish: "globe", add_language: "globe", remove_language: "globe", save_version: "folder", load_version: "folder", delete_version: "folder" };

// Splits a long summary into a short title and the rest, so nothing important is cut off.
function summaryBlocks(g, title, message, trailing) {
  const m = String(message || "").trim();
  if (m.length <= 60) return [header(g, m || title, trailing)];
  const first = cut(m, 60);
  const rest = m.slice(first.replace(/…$/, "").length).replace(/^[\s,;:.–—-]+/, "");
  return [header(g, title, trailing), list([row(first, rest)])];
}

export function buildGlance({ op, title, ok, message, site, change, args = {} }) {
  if (!ok) {
    const m = String(message || "Something went wrong.");
    return m.length <= 60 ? [header("x", "Couldn't do that", "Spoken"), list([row(m)])] : summaryBlocks("x", "Couldn't do that", m, "Spoken");
  }
  const g = OP_ICON[op] || "globe";
  switch (op) {
    case "stats": {
      if (!site?.published || !site?.last_7_days) return [header("chart", "Website visitors", "Spoken"), list([row("Not published yet", "Say “publish it” to go live, then visits are counted.")])];
      const w = site.last_7_days, t = site.today;
      const blocks = [header("chart", "Website visitors", "Last 7 days"), { type: "stats", items: [stat("Visits", String(w.visits), t.visits ? `+${t.visits} today` : "", "good"), stat("Call taps", String(w.calls), t.calls ? `+${t.calls} today` : ""), stat("Directions", String(w.directions), t.directions ? `+${t.directions} today` : "")] }];
      const days = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const key = d.toLocaleDateString("en-CA");
        days.push([d.toLocaleDateString("en-CA", { weekday: "short" }).slice(0, 3), (site.by_day || []).find((x) => x.date === key)?.visits || 0]);
      }
      if (days.some(([, v]) => v > 0)) blocks.push({ type: "bars", title: "Visits per day", labels: days.map(([l]) => cut(l, 12)), values: days.map(([, v]) => v) });
      return blocks;
    }
    case "orders": {
      const o = site?.orders || [];
      if (!o.length) return [header("dollar", "No orders yet", "Spoken")];
      return [header("dollar", "Orders", cut(message.match(/\$[\d,.]+ in sales/)?.[0] || plural(o.length, "order"), 40)), list(o.map((x) => row(`${x.id} · ${x.customer}`, x.items, x.total)))];
    }
    case "messages": {
      const m = site?.messages || [];
      if (!m.length) return [header("mail", "No messages yet", "Spoken")];
      return [header("mail", "Messages", plural(m.length, "message")), list(m.map((x) => row(x.name || x.email || "Visitor", x.message, ago(x.at), "person")))];
    }
    case "show": {
      if (!site?.exists) return [header("globe", "No website yet", "Spoken"), list([row("Describe your business", "For example: I run a bakery in Mississauga, make me a site.")])];
      const secs = site.sections || [];
      return [header("globe", site.business?.name || "Your website", `${plural(secs.length, "section")} · ${site.theme || ""}`), list(secs.map((s) => row(s.label || s.type, s.heading || s.text || "")), site.published ? "Live" : "Not published yet")];
    }
    case "history": {
      const v = site?.versions || [];
      return [header("clock", "Recent changes", plural(Math.max(0, v.length - 1), "earlier version")), list(v.map((x) => row(x.change || "Change", x.business || "", x.steps_back === 0 ? "now" : x.when)))];
    }
    case "list_versions": {
      const v = site?.versions || [];
      if (!v.length) return [header("folder", "No saved versions yet", "Spoken")];
      return [header("folder", "Saved versions", plural(v.length, "version")), list(v.map((x) => row(`v${x.n} · ${x.name}`, x.auto ? "Autosave" : "", x.at ? ago(x.at) : "", "folder")))];
    }
    case "texts": {
      const n = site?.texts?.length || 0;
      return [header("globe", n ? "Translating the site" : "Already translated", plural(n, "text")), ...(n ? [list(site.texts.slice(0, 3).map((x) => row(x.text, x.key.startsWith("ui:") ? "Page label" : "Your text")))] : [])];
    }
    case "review": {
      const r = site || {};
      return [header("sparkle", "Website check", r.score !== undefined ? `${r.score}/100` : ""), ...(r.score !== undefined ? [{ type: "progress", style: "bar", value: r.score, max: 100, label: cut(r.verdict || "Readiness", 60), tone: r.score >= 75 ? "good" : r.score >= 45 ? "neutral" : "bad" }] : []), list((r.suggestions || []).map((s) => row(s.title, s.why, "", "sparkle")), "Next best additions")];
    }
    case "a11y": {
      const c = site || {};
      const tone = c.score >= 85 ? "good" : c.score >= 60 ? "neutral" : "bad";
      const issues = (c.issues || []).map((x) => row(x.title, x.why, "", "x"));
      return [header("heart", "Accessibility check", c.score !== undefined ? `${c.score}/100` : ""), ...(c.colors ? [{ type: "stats", items: [stat("Text contrast", `${c.colors.text}:1`, "", c.colors.text >= 4.5 ? "good" : "bad"), stat("Buttons", `${c.colors.buttons}:1`, "", c.colors.buttons >= 4.5 ? "good" : "bad"), stat("Small text", `${c.colors.small_text}:1`, "", c.colors.small_text >= 4.5 ? "good" : "bad")] }] : [{ type: "progress", value: c.score || 0, max: 100, tone }]), list(issues.length ? issues : [row("Nothing to fix", (c.passed || []).slice(0, 2).join(". "), "", "check")], issues.length ? "To fix" : "All good")];
    }
    case "adjust_prices": {
      const d = change?.details;
      if (!d?.items?.length) break;
      return [header("dollar", `${plural(d.items.length, "price")} ${d.how}`, "Spoken"), list(d.items.map((x) => row(x.name, "", `${x.before} → ${x.after}`)))];
    }
    case "publish": {
      const url = String(message).match(/https?:\/\/\S+/)?.[0];
      return [header("globe", "Your website is live", "Spoken"), ...(url ? [{ type: "keyValue", pairs: [["Link", cut(url, 64)]] }] : [])];
    }
    case "add_language": {
      const langs = site?.languages || [];
      return [...summaryBlocks("globe", "New language added", message, "Spoken"), ...(langs.length > 1 ? [{ type: "badges", items: langs.slice(0, 3).map((l) => ({ text: cut(l, 24), tone: "good" })) }] : [])];
    }
  }
  return summaryBlocks(g, title || "Website updated", message, site?.business?.name || "Spoken");
}

// Checks a card against VoiceOS's documented limits; returns a list of problems (empty if valid).
export function checkGlance(blocks) {
  const errs = [];
  const len = (v, a, b, where) => { if (typeof v !== "string" || v.length < a || v.length > b) errs.push(`${where}: "${v}" not ${a}-${b} chars`); };
  if (!Array.isArray(blocks) || blocks.length < 1 || blocks.length > 3) errs.push(`card has ${blocks?.length} blocks (1-3)`);
  let charts = 0;
  for (const [i, b] of (blocks || []).entries()) {
    const at = `block ${i} ${b.type}`;
    if (b.icon !== undefined && !GLYPHS.has(b.icon)) errs.push(`${at}: icon ${b.icon}`);
    switch (b.type) {
      case "header": len(b.title, 1, 60, at + " title"); if (b.trailing !== undefined) len(b.trailing, 1, 40, at + " trailing"); break;
      case "list": if (b.header !== undefined) len(b.header, 1, 60, at + " header"); if (!b.rows?.length || b.rows.length > 6) errs.push(`${at}: ${b.rows?.length} rows`);
        for (const r of b.rows || []) { len(r.title, 1, 60, at + " row title"); if (r.subtitle !== undefined) len(r.subtitle, 1, 72, at + " subtitle"); if (r.trailing !== undefined) len(r.trailing, 1, 24, at + " trailing"); if (r.icon !== undefined && !GLYPHS.has(r.icon)) errs.push(`${at}: row icon ${r.icon}`); }
        break;
      case "stats": if (!b.items?.length || b.items.length > 3) errs.push(`${at}: items`); for (const s of b.items || []) { len(s.label, 1, 48, at + " label"); len(s.value, 1, 20, at + " value"); if (s.delta !== undefined) len(s.delta, 1, 12, at + " delta"); } break;
      case "bars": charts++; if (b.labels?.length < 2 || b.labels?.length > 7 || b.values?.length !== b.labels?.length) errs.push(`${at}: labels/values`); for (const l of b.labels || []) len(l, 1, 12, at + " label"); if (b.values?.some((v) => !(v >= 0))) errs.push(`${at}: negative value`); break;
      case "keyValue": if (!b.pairs?.length || b.pairs.length > 5) errs.push(`${at}: pairs`); for (const [k, v] of b.pairs || []) { len(k, 1, 32, at + " label"); len(v, 1, 64, at + " value"); } break;
      case "badges": if (!b.items?.length || b.items.length > 3) errs.push(`${at}: items`); for (const x of b.items || []) len(x.text, 1, 24, at + " text"); break;
      case "progress": if (!(b.value >= 0)) errs.push(`${at}: value`); if (b.label !== undefined) len(b.label, 1, 60, at + " label"); break;
      default: errs.push(`${at}: unknown type`);
    }
  }
  if (charts > 1) errs.push("more than one chart");
  return errs;
}
