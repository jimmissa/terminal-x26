// The editor's "What you can say" panel: every VoiceOS tool, grouped, with an example phrase.
// Built from voiceos-integration/tools.mjs so the list and the count always match the real tools.
import { TOOLS } from "../voiceos-integration/tools.mjs";

const GUIDE = [
  ["Build & check", {
    create_site: "I run a bakery called Rise & Crumb, make me a website",
    start_over: "Start over",
    show: "What's on my site?",
    review: "How's my website looking?",
  }],
  ["Content & sections", {
    add_section: "Add a banner saying we're closed Monday",
    remove_section: "Remove the reviews",
    edit_section: "Make the about section funnier",
    set_items: "Add a cinnamon bun for $4 to the menu",
    edit_item: "Croissants are $5 now",
    adjust_prices: "Raise all prices 5%",
    move_section: "Move the reviews above the menu",
    update_business: "Our phone number is 905-555-0199",
    set_hours: "We're open Sundays 10 to 4",
  }],
  ["Look & feel", {
    set_theme: "Make it feel more elegant",
    set_colors: "Make it navy with gold buttons",
    set_text_style: "Make the title green, in Times New Roman",
    set_layout: "Centre the title",
    set_size: "Make the reviews a little smaller",
    set_animation: "Make the site feel more alive",
    set_scene: "Put cars driving across the header",
    show_options: "Show me it in each theme",
    choose_option: "The second one",
  }],
  ["Photos & video", {
    set_image: "Use a coffee photo at the top",
    photo_file: "Use the newest photo in my Downloads",
    video_file: "Use my newest video as the header",
    set_video: "Remove the header video",
    describe_photo: "Describe the header photo as a sourdough loaf",
  }],
  ["Pages & menu", {
    add_page: "Add a blank page called Let's Talk",
    set_page: "Put the menu on its own page",
    remove_page: "Remove the Let's Talk page",
    set_menu_order: "Put Let's Talk at the far right of the menu",
  }],
  ["Shop, orders & messages", {
    add_product: "Add a product: sourdough loaf, $9",
    edit_product: "The sourdough is $10 now",
    orders: "Any new orders?",
    messages: "Do I have any new messages?",
    stats: "How many people visited this week?",
  }],
  ["Versions & history", {
    undo: "Undo that",
    redo: "Put that back",
    save_version: "Save this version as Airplane website",
    load_version: "Go back to v1",
    list_versions: "What versions do I have?",
    history: "What changed today?",
    go_back: "Go back to how it looked this morning",
  }],
  ["Languages & accessibility", {
    texts: "Add a French version",
    add_language: "(the second step of adding a language)",
    remove_language: "Remove the French version",
    a11y: "Is my site accessible?",
    set_accessibility: "Make my site more accessible",
  }],
  ["Publish", {
    publish: "Publish it",
  }],
];

export function toolGuide() {
  const byOp = new Map(TOOLS.map((t) => [t.op, t]));
  const used = new Set();
  const groups = GUIDE.map(([category, ops]) => ({
    category,
    tools: Object.entries(ops).filter(([op]) => byOp.has(op)).map(([op, example]) => {
      used.add(op);
      const t = byOp.get(op);
      return { name: t.name, title: t.title, op, example };
    }),
  })).filter((g) => g.tools.length);
  const rest = TOOLS.filter((t) => !used.has(t.op)).map((t) => ({ name: t.name, title: t.title, op: t.op, example: (t.description.match(/"([^"]{6,80})"/) || [])[1] || "" }));
  if (rest.length) groups.push({ category: "More", tools: rest });
  return { count: TOOLS.length, groups };
}

// Which tool a request from the VoiceOS tool server corresponds to (read-only tools never change the site).
export function toolForRequest(method, path, kind) {
  if (method === "GET") return { "/api/orders": "orders", "/api/messages": "messages", "/api/site": "show", "/api/stats": "stats", "/api/history": "history", "/api/texts": "texts", "/api/review": "review", "/api/accessibility": "a11y" }[path] || null;
  if (method === "POST" && path === "/api/upload") return kind === "video" ? "video_file" : "photo_file";
  return null;
}
