// Guided setup: the basics every small-business site needs, and which are still missing or still sample content.
// Shared by the server (tool results tell VoiceOS what to ask next) and the editor (the Setup checklist).

export const PLACEHOLDER_PHONE = "(905) 555-0142";

const realPhone = (b) => !!b.phone && b.phone !== PLACEHOLDER_PHONE;
const realEmail = (b) => !!b.email && b.email !== b.sampleEmail;
const samples = (s) => (s?.items || []).filter((i) => i.sample);

// Each step: key, short label, whether it's done, the question to ask, and an example answer.
export function setupSteps(site) {
  if (!site) return [];
  const b = site.business;
  const sec = (t) => site.sections.find((s) => s.type === t);
  const menu = sec("menu"), shop = sec("shop"), about = sec("about"), reviews = sec("testimonials");
  const steps = [
    { key: "phone", label: "Phone number", done: realPhone(b),
      ask: b.phone ? "The call button has a placeholder number. What's the real business phone number?" : "What's the business phone number?",
      example: "Our number is 905 555 0199", tool: "spoken_update_business (phone)" },
    { key: "address", label: "Street address", done: !!b.address,
      ask: `What's the street address${b.city ? ` in ${b.city}` : ""}? It goes on the map and directions.`,
      example: "We're at 100 City Centre Drive", tool: "spoken_update_business (address)" },
    { key: "hours", label: "Opening hours", done: !!b.hoursSet,
      ask: "What are your opening hours?", example: "Weekdays 8 to 6, Saturday 9 to 5, closed Sunday", tool: "spoken_set_hours (one call per group of days)" },
    { key: "offer", label: "What you sell", done: (!!menu && (menu.items || []).length > 0 && !samples(menu).length) || (!!shop && (shop.products || []).length > 0),
      ask: menu && samples(menu).length
        ? `The menu still has sample items (${samples(menu).map((i) => i.name).join(", ")}). What do you actually sell, and for how much?`
        : "What do you sell or offer, with prices? I'll put it on the site.",
      example: "Sourdough is $9, croissants $4.50, cookies $3", tool: "spoken_set_items (mode replace) or spoken_edit_item" },
    { key: "email", label: "Email", done: realEmail(b),
      ask: b.email ? "The email on the site is a placeholder. What email should customers use?" : "What email should customers use to reach you?",
      example: "hello@risecrumb.ca", tool: "spoken_update_business (email)" },
  ];
  if (about) steps.push({ key: "about", label: "Your story", done: !about.sample,
    ask: "The About section has sample text. How did the business start, and what makes it special?",
    example: "My grandmother taught me to bake; we opened in 2019", tool: "spoken_edit_text (section about, body — write it in their voice)" });
  if (reviews) steps.push({ key: "reviews", label: "Real reviews", done: !samples(reviews).length,
    ask: "The reviews on the site are made-up samples. Do you have real quotes from customers? If not, I can remove that section.",
    example: "Sarah said: best croissants in town", tool: "spoken_set_items (section reviews, mode replace) or spoken_remove_section" });
  const skipped = new Set(site.setupSkipped || []);
  return steps.map((s) => ({ ...s, skipped: !s.done && skipped.has(s.key), done: s.done || skipped.has(s.key) }));
}

// What the voice assistant should ask next, for tool results.
export function nextStep(site) {
  const steps = setupSteps(site);
  if (!steps.length) return null;
  const left = steps.filter((s) => !s.done);
  const progress = `${steps.length - left.length} of ${steps.length} basics done`;
  if (!left.length) return { done: true, progress, note: "All the basics are filled in. If you haven't yet, mention once that the site is ready to publish." };
  const s = left[0];
  return {
    step: s.key, ask: s.ask, progress, still_missing: left.map((x) => x.label),
    how: `When they answer, call ${s.tool}.`,
    if_declined: s.key === "reviews"
      ? "If they have no real reviews, call spoken_remove_section with section reviews: made-up quotes shouldn't go live."
      : `If they don't have it or want to skip it, call spoken_skip_setup with step "${s.key}".`,
    note: "After confirming the change, ask the owner this in your own words. One question at a time. If they're in the middle of something else, finish that first.",
  };
}
