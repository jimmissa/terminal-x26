// Starter content for a new site, chosen from what the owner says their business is.
import { findPhotos } from "./photos.mjs";

const KINDS = [
  { match: /bak|pastr|cake|cupcake|bread|patisser|dessert/, kind: "bakery", theme: "warm", photos: "bakery bread pastry croissant cupcakes cookies",
    menuHeading: "Fresh from the oven", button: "See today's bakes",
    items: [["Sourdough loaf", "Naturally leavened, baked every morning", "$9"], ["Butter croissant", "72 hours of folding, worth every minute", "$4.50"], ["Seasonal fruit tart", "Whatever the market had this week", "$6"], ["Chocolate chip cookie", "Crisp edges, soft middle", "$3"]] },
  { match: /caf|coffee|espresso|\btea\b|tea ?room|tea ?house/, kind: "cafe", theme: "warm", photos: "cafe coffee latte interior",
    menuHeading: "On the menu", button: "View the menu",
    items: [["Flat white", "Double ristretto, silky milk", "$5"], ["Pour-over", "Single origin, rotating weekly", "$6"], ["Avocado toast", "Sourdough, chili, lemon", "$12"], ["Almond croissant", "Baked in-house", "$5"]] },
  { match: /pizz|italian/, kind: "pizzeria", theme: "bold", photos: "pizza italian restaurant",
    menuHeading: "Our pizzas", button: "Order now",
    items: [["Margherita", "San Marzano, fior di latte, basil", "$16"], ["Diavola", "Spicy salami, chili honey", "$19"], ["Funghi", "Wild mushrooms, thyme, garlic", "$18"], ["Tiramisu", "Made fresh daily", "$9"]] },
  { match: /restaur|bistro|kitchen|food|grill|diner|catering/, kind: "restaurant", theme: "elegant", photos: "restaurant dining food dinner",
    menuHeading: "The menu", button: "Book a table",
    items: [["Seasonal salad", "Local greens, citrus, toasted seeds", "$14"], ["Braised short rib", "Root vegetables, red wine jus", "$32"], ["Catch of the day", "Ask your server", "MP"], ["Olive oil cake", "Crème fraîche, berries", "$11"]] },
  { match: /barber/, kind: "barbershop", theme: "bold", photos: "barber barbershop grooming",
    menuHeading: "Services", button: "Book a chair",
    items: [["Classic cut", "Consultation, cut and style", "$35"], ["Skin fade", "Precision fade, line-up", "$40"], ["Hot towel shave", "Straight razor, hot towel", "$35"], ["Beard trim", "Shape and tidy", "$20"]] },
  { match: /salon|hair|beauty|nail|spa|lash/, kind: "salon", theme: "playful", photos: "salon hair beauty",
    menuHeading: "Services", button: "Book an appointment",
    items: [["Cut & style", "Wash, cut and blow-dry", "$65"], ["Colour", "Single process, toner included", "$110"], ["Balayage", "Hand-painted highlights", "$180"], ["Blowout", "Wash and style", "$45"]] },
  { match: /yoga|pilates|wellness|meditat|massage/, kind: "studio", theme: "fresh", photos: "yoga wellness meditation",
    menuHeading: "Classes", button: "Book a class",
    items: [["Morning flow", "60 minutes, all levels", "$22"], ["Yin & restore", "Slow, deep stretching", "$22"], ["Intro month", "Unlimited classes for new students", "$89"], ["Private session", "One-on-one, tailored to you", "$95"]] },
  { match: /gym|fitness|personal train|crossfit|boxing|kickbox/, kind: "gym", theme: "bold", photos: "gym fitness workout training",
    menuHeading: "Memberships", button: "Start your free week",
    items: [["Drop-in", "One day, full access", "$20"], ["Monthly", "Unlimited access and classes", "$79"], ["Personal training", "Five one-hour sessions", "$350"], ["Student", "Monthly, with valid ID", "$55"]] },
  { match: /flor|flower|plant|garden|landscap/, kind: "florist", theme: "fresh", photos: "florist flowers bouquet garden",
    menuHeading: "Arrangements", button: "Order flowers",
    items: [["Market bouquet", "The best stems of the week", "$45"], ["Wedding consultation", "Bridal and event florals", "Free"], ["Weekly subscription", "Fresh flowers every Friday", "$40/wk"], ["Potted orchid", "Easy care, long-lasting", "$55"]] },
  { match: /dent|clinic|doctor|health|physio|chiro|optom|vet/, kind: "clinic", theme: "ocean", photos: "dental clinic health",
    menuHeading: "Services", button: "Book a visit",
    items: [["Check-up & cleaning", "Exam, cleaning and polish", "Covered by most plans"], ["Whitening", "In-office, one visit", "$350"], ["Emergency visits", "Same-day appointments", "Call us"], ["Kids' dentistry", "Gentle care for little ones", "Covered by most plans"]] },
  { match: /clean|maid|janitor/, kind: "cleaning service", theme: "ocean", photos: "cleaning home service",
    menuHeading: "Services", button: "Get a quote",
    items: [["Standard clean", "Kitchen, bathrooms, floors, dusting", "from $120"], ["Deep clean", "Inside appliances, baseboards, windows", "from $240"], ["Move-out clean", "Get your deposit back", "from $280"], ["Office cleaning", "Evening and weekend service", "Quote"]] },
  { match: /construct|contract|renov|plumb|electric|roof|handy/, kind: "contractor", theme: "minimal", photos: "construction contractor renovation",
    menuHeading: "What we do", button: "Request a quote",
    items: [["Kitchens", "Full renovations, design to finish", "Quote"], ["Bathrooms", "Tile, fixtures, waterproofing", "Quote"], ["Basements", "Finishing and legal units", "Quote"], ["Repairs", "No job too small", "from $95/hr"]] },
  { match: /pet|dog|cat|groom/, kind: "pet care", theme: "playful", photos: "dog pet grooming vet",
    menuHeading: "Services", button: "Book a visit",
    items: [["Full groom", "Bath, cut, nails, ears", "from $70"], ["Bath & tidy", "For in-between visits", "from $45"], ["Nail trim", "Walk-ins welcome", "$15"], ["Puppy intro", "A gentle first groom", "$40"]] },
  { match: /shop|store|boutique|cloth|retail|apparel/, kind: "shop", theme: "minimal", photos: "retail clothing store boutique",
    menuHeading: "Shop the collection", button: "Visit the shop",
    items: [["New arrivals", "Fresh pieces every week", "from $40"], ["Essentials", "The basics, done well", "from $25"], ["Gift cards", "Any amount", "$25+"], ["Alterations", "Free with purchase", "Free"]] },
];
const DEFAULT_KIND = { kind: "business", theme: "minimal", photos: "business team office", menuHeading: "What we offer", button: "Get in touch",
  items: [["Consultation", "Tell us what you need", "Free"], ["Standard package", "Our most popular option", "Quote"], ["Premium package", "Everything, handled", "Quote"], ["Support", "We're here after the job's done", "Included"]] };

export function kindFor(type) {
  const t = String(type || "").toLowerCase();
  return KINDS.find((k) => k.match.test(t)) || DEFAULT_KIND;
}

let n = 0;
export const newId = (type) => `${type}-${Date.now().toString(36)}${(n++).toString(36)}`;

export function sectionDefaults(type, site) {
  const b = site?.business || {};
  const k = kindFor(b.type);
  const used = (site?.sections || []).flatMap((s) => [s.image, ...(s.images || [])]).filter(Boolean);
  const photos = findPhotos(`${b.type} ${k.photos}`, 8, used);
  const city = b.city ? ` in ${b.city}` : "";
  switch (type) {
    case "hero": return { heading: b.name || "Your business", subheading: b.tagline || `A ${b.type || k.kind}${city}.`, button: k.button, image: photos[0] };
    case "announcement": return { text: "Now open — come say hello!" };
    case "about": return { heading: "Our story", body: `${b.name || "We"} started with a simple idea: do one thing well, and treat every customer like a neighbour. We're a small, local ${b.type || k.kind}${city}, and we'd love to meet you.`, image: photos[1] || photos[0] };
    case "menu": return { heading: k.menuHeading, subheading: "", items: k.items.map(([name, description, price]) => ({ name, description, price })) };
    case "gallery": return { heading: "Take a look", images: photos.slice(0, 6) };
    case "testimonials": return { heading: "What people say", items: [
      { quote: "The best in the neighbourhood. I come back every week.", author: "Priya S." },
      { quote: "Friendly, fast, and genuinely great. Highly recommend.", author: "Marcus L." },
      { quote: "Exactly what I was looking for. Ten out of ten.", author: "Hannah K." } ] };
    case "hours": return { heading: "Opening hours" };
    case "map": return { heading: b.city ? `Come visit us in ${b.city}` : "Come visit us" };
    case "form": return { heading: "Send us a message", body: "We usually reply within a day.", button: "Send message" };
    case "video": return { heading: "See us in action" };
    case "call": return { heading: "Questions? Give us a call.", subheading: "Talk to a real person" };
    case "contact": return { heading: "Get in touch", body: "Questions, orders or bookings — we'd love to hear from you.", button: "Email us" };
    default: return {};
  }
}

export function starterSite({ business_name, business_type, city, tagline, theme }) {
  const k = kindFor(business_type);
  const site = {
    business: {
      name: business_name || "My Business", type: business_type || k.kind, city: city || "",
      tagline: tagline || "", phone: "", email: "", address: "",
      hours: { mon: "8am – 6pm", tue: "8am – 6pm", wed: "8am – 6pm", thu: "8am – 6pm", fri: "8am – 8pm", sat: "9am – 5pm", sun: "Closed" },
    },
    theme: theme || k.theme,
    sections: [],
  };
  // Blank canvas: only the header. Everything else is added by voice.
  for (const type of ["hero"]) {
    site.sections.push({ id: newId(type), type, ...sectionDefaults(type, site) });
  }
  return site;
}

export const slugify = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
