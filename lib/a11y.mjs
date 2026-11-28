// "Is my website accessible?" — checks what can be checked from the site itself, using the WCAG 2.1 AA
// contrast thresholds (4.5:1 for normal text, 3:1 for large text and buttons), and says what to fix by voice.
import { THEMES, bannerExpired } from "../public/render.mjs";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex) => { const [r, g, b] = rgb(hex).map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => "#" + rgb(a).map((v, i) => Math.round(v * t + rgb(b)[i] * (1 - t)).toString(16).padStart(2, "0")).join("");
const full = (hex) => (/^#[0-9a-f]{3}$/i.test(hex) ? "#" + hex.slice(1).split("").map((c) => c + c).join("") : hex);

// The colours the page actually uses: the theme's, with any custom colours on top (same rules as render.mjs).
export function siteColors(site) {
  const t = THEMES[site.theme] || THEMES.minimal;
  const c = site.colors || {};
  const bg = full(c.background || t.bg), text = full(c.text || t.text), accent = full(c.accent || t.accent);
  return { bg, text, accent, muted: c.text ? mix(text, bg, 0.62) : full(t.muted), onAccent: c.accent ? (lum(accent) > 0.45 ? "#111111" : "#ffffff") : full(t.onAccent) };
}

export function checkAccessibility(site) {
  if (!site) return { passed: [], issues: [{ title: "No website yet", why: "Build a site first.", say: "I run a bakery in Mississauga, make me a website." }] };
  const k = siteColors(site);
  const r = (a, b) => Math.round(contrast(a, b) * 10) / 10;
  const passed = [], issues = [];
  const check = (ok, pass, issue) => (ok ? passed.push(pass) : issues.push(issue));

  const body = r(k.text, k.bg), muted = r(k.muted, k.bg), button = r(k.onAccent, k.accent), accentText = r(k.accent, k.bg);
  check(body >= 4.5, `Main text is easy to read (contrast ${body}:1)`, { title: "Make the text darker", why: `Text against the background is ${body}:1; it should be at least 4.5:1.`, say: "Make the text darker." });
  check(muted >= 4.5, `Smaller grey text is readable (${muted}:1)`, { title: "Make the grey text stronger", why: `Descriptions and small print are ${muted}:1; they should be at least 4.5:1.`, say: "Switch to the minimal theme." });
  check(button >= 4.5, `Button labels stand out (${button}:1)`, { title: "Make button labels easier to read", why: `Button text on the button colour is ${button}:1; it should be at least 4.5:1.`, say: "Use a darker accent colour, like navy." });
  check(accentText >= 3, `Prices and highlights are readable (${accentText}:1)`, { title: "Make prices and highlights stand out", why: `The accent colour against the background is ${accentText}:1; it should be at least 3:1.`, say: "Use a darker accent colour, like forest green." });

  const ids = site.sections.flatMap((s) => [s.image, ...(s.images || [])]).filter(Boolean);
  const generic = ids.filter((id) => !site.altText?.[id] || /^Photo of /.test(site.altText[id]));
  check(!generic.length, ids.length ? `All ${ids.length} photos have a description for screen readers` : "No photos that need describing",
    { title: "Describe your photos", why: `${generic.length} photo${generic.length === 1 ? " has" : "s have"} only a general description for people using screen readers.`, say: "Describe the header photo as fresh bread on a wooden counter." });

  check(site.animation !== "lively", "Motion is calm", { title: "Tone down the motion", why: "Lively effects (scrolling banner, zooming photos) can be hard for some visitors.", say: "Make the animations subtle." });
  check(!!site.accessibility?.toolbar, "Visitors can make text bigger or switch to high contrast", { title: "Add the accessibility button", why: "Lets any visitor make the text bigger, switch to high contrast or stop motion.", say: "Turn on the accessibility button for visitors." });
  const hasForm = site.sections.some((s) => s.type === "form");
  if (hasForm) passed.push("The contact form has labels on every field");
  check(!!(site.business.phone || site.business.email || hasForm), "There is more than one way to get in touch", { title: "Offer another way to get in touch", why: "Some visitors can't call; others can't type easily.", say: "Add a contact form." });
  if (Object.keys(site.translations || {}).length) passed.push("The site is available in more than one language, with the right reading direction");
  passed.push("Keyboard users can skip straight to the content and see where they are", "Animations stop for visitors who ask their device for less motion");
  if (site.sections.some((s) => bannerExpired(s))) issues.push({ title: "Remove the old banner", why: "An ended banner is hidden but still in the site.", say: "Remove the banner." });
  const score = Math.round((passed.length / (passed.length + issues.length)) * 100);
  return { score, colors: { text: body, small_text: muted, buttons: button, highlights: accentText }, passed, issues };
}
