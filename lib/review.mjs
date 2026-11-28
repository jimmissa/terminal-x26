// "How's my website looking? What should I add next?" — checks the site the way a customer would use it
// and suggests the three changes that would help most, each with something the owner can just say.
import { starterSite, sectionDefaults, slugify } from "./templates.mjs";
import { bannerExpired } from "../public/render.mjs";

const SAMPLE_PHONE = "(905) 555-0142";

export function reviewSite(site, { stats, messages = [], orders = [] } = {}) {
  if (!site) return { score: 0, verdict: "No website yet", suggestions: [{ title: "Build your website", why: "Describe your business and Spoken builds the first version.", say: "I run a bakery in Mississauga called Rise & Crumb, make me a website." }], good: [] };
  const b = site.business;
  const has = (t) => site.sections.find((s) => s.type === t);
  const starter = starterSite({ business_name: b.name, business_type: b.type, city: b.city });
  const sampleQuotes = new Set((sectionDefaults("testimonials", starter).items || []).map((i) => i.quote));
  const ownPhoto = (id) => typeof id === "string" && id.startsWith("/uploads/");
  const photos = site.sections.flatMap((s) => [s.image, ...(s.images || []), ...(s.products || []).map((p) => p.image)]).filter(Boolean);

  // Each check: points if it passes; otherwise a suggestion. Earlier checks matter more to customers.
  const checks = [
    { pts: 15, ok: !!(b.phone && b.phone !== SAMPLE_PHONE) || !!(b.email && b.email !== `hello@${slugify(b.name)}.ca`) || !!has("form"),
      fix: b.phone === SAMPLE_PHONE ? { title: "Use your real phone number", why: "The call button still dials a sample number.", say: "Our phone number is 905 555 1234." }
        : { title: "Let customers reach you", why: "There's no phone number, email or contact form yet.", say: "Add a click-to-call button, our number is 905 555 1234." } },
    { pts: 12, ok: !!(b.address || b.city) && !!has("map"),
      fix: { title: "Show where you are", why: "A map with directions turns visitors into walk-ins.", say: `Add a map, we're at 88 Main Street${b.city ? `, ${b.city}` : ""}.` } },
    { pts: 12, ok: !!has("hours") && JSON.stringify(b.hours) !== JSON.stringify(starter.business.hours),
      fix: has("hours") ? { title: "Set your real opening hours", why: "The hours shown are still the sample ones.", say: "We're open weekdays 8 to 6 and Saturdays 9 to 4, closed Sundays." }
        : { title: "Add opening hours", why: "It's the first thing most visitors look for.", say: "Add our hours: weekdays 8 to 6, closed Sundays." } },
    { pts: 12, ok: !!(has("menu")?.items?.some((i) => /\d/.test(i.price)) || has("shop")?.products?.length),
      fix: { title: `Show your ${/salon|barber|clinic|clean|contract|studio|gym/.test(b.type || "") ? "services" : "menu"} and prices`, why: "People decide faster when they can see what you offer and what it costs.", say: "Add our menu: croissants $4.50, sourdough $9, coffee $3." } },
    { pts: 10, ok: !!site.published,
      fix: { title: "Publish the website", why: "It's only visible here until you publish it.", say: "Publish it." } },
    { pts: 9, ok: photos.some(ownPhoto),
      fix: { title: "Add your own photos", why: "Every photo is a stock photo. Real photos of your place build trust.", say: "Use the newest photo in my Downloads for the header." } },
    { pts: 8, ok: !!has("testimonials") && has("testimonials").items?.some((i) => !sampleQuotes.has(i.quote)),
      fix: has("testimonials") ? { title: "Use real customer reviews", why: "The reviews shown are samples.", say: "Replace the reviews with: “Best croissant in town” by Sarah M." }
        : { title: "Add customer reviews", why: "Reviews from real customers are the strongest reason to visit.", say: "Add a review from Sarah: best croissant in town." } },
    { pts: 7, ok: !!has("about"),
      fix: { title: "Tell your story", why: "An About section makes a small business feel personal.", say: "Add an about section: we're a family bakery that opened in 2019." } },
    { pts: 5, ok: !!(b.tagline && b.tagline.length > 10),
      fix: { title: "Add a tagline", why: "One line under your name that says why you're special.", say: "Our tagline is fresh bread every morning since 2019." } },
    { pts: 5, ok: !!has("form") || !!has("call"),
      fix: { title: "Add a contact form", why: "Visitors can message you any time, and you hear them by asking “any new messages?”.", say: "Add a contact form." } },
    { pts: 5, ok: !!Object.keys(site.translations || {}).length,
      fix: { title: "Add a second language", why: `Many customers${b.city ? ` in ${b.city}` : ""} would rather read in their own language.`, say: "Add a Punjabi version of the site." } },
  ];
  const expired = site.sections.filter((s) => bannerExpired(s));
  const score = checks.reduce((a, c) => a + (c.ok ? c.pts : 0), 0);
  const suggestions = [
    ...(expired.length ? [{ title: "Remove the old banner", why: `“${expired[0].text}” has ended and is hidden now.`, say: "Remove the banner." }] : []),
    ...checks.filter((c) => !c.ok).map((c) => c.fix),
  ].slice(0, 3);
  const good = [];
  if (site.published && stats?.last_7_days?.visits) good.push(`${stats.last_7_days.visits} visit${stats.last_7_days.visits === 1 ? "" : "s"} this week`);
  if (messages.length) good.push(`${messages.length} message${messages.length === 1 ? "" : "s"} from visitors`);
  if (orders.length) good.push(`${orders.length} order${orders.length === 1 ? "" : "s"}`);
  const verdict = score >= 85 ? "Ready for customers" : score >= 60 ? "Almost there" : score >= 35 ? "Good start" : "Just getting started";
  return { score, verdict, suggestions, good, sections: site.sections.length };
}
