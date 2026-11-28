// One list of tools, used both to write voiceos.integration.json and by server.ts.
// `op` is the operation name in ../lib/ops.mjs (or undo/publish/show handled by the web app).

const SECTION = { type: "string", description: "Which section, as the user said it: header, banner, about, menu, services, prices, gallery, photos, reviews, hours, map, call button, contact. Use \"that\" for the section just changed." };
const THEME_ENUM = ["warm", "fresh", "bold", "elegant", "playful", "minimal", "ocean"];

// Confirmation cards (docs.voiceos.com/integrations/confirmations.md): VoiceOS shows these before the tool runs.
// Only on big, hard-to-reverse actions, so everyday edits stay instant.
const confirm = (title, children, action) => ({ schemaVersion: 1, root: { type: "card", title, children, footer: [{ type: "actions", items: [{ label: "Cancel", role: "cancel" }, { label: action, role: "confirm", color: "accent" }] }] } });
const say = (text, variant = "body") => ({ type: "text", text, variant });

export const TOOLS = [
  {
    name: "spoken_create_site", op: "create_site", title: "Build a new website",
    description: "Start a brand-new small-business website in Spoken from a description of the business. It starts as a blank canvas with just a header (name, tagline, photo); everything else is added by voice afterwards. Use when the user describes their business and asks for a website (\"I run a bakery in Mississauga called Rise & Crumb, make me a site\"). Replaces any current site.",
    inputSchema: { type: "object", properties: {
      business_name: { type: "string", description: "The business name exactly as the user said it. If they didn't name it, invent a short, warm name." },
      business_type: { type: "string", description: "What the business is, in 1-3 words: bakery, cafe, barbershop, yoga studio, dental clinic, florist..." },
      city: { type: "string", description: "City or neighbourhood, if mentioned." },
      tagline: { type: "string", description: "A short, friendly one-line tagline for the business (write one if the user didn't)." },
      theme: { type: "string", enum: THEME_ENUM, description: "Optional look. Omit to pick one that suits the business." },
    }, required: ["business_name", "business_type"] },
    confirmation: confirm("Build a new website", [say("Check the name before it goes on the site. If there is already a site, it is saved as an autosave version first.", "caption"), { type: "textField", bind: "business_name", label: "Business name", required: true }, { type: "textField", bind: "business_type", label: "What the business is", required: true }, { type: "textField", bind: "city", label: "City" }], "Build the site"),
  },
  {
    name: "spoken_start_over", op: "start_over", title: "Start over",
    description: "Wipe the Spoken website completely and return to the empty starting screen: no business, no header, nothing. Use for \"start over\", \"reset\", \"blank canvas\", \"clear everything\", \"from scratch\". Never remove sections one by one to clear the site. Afterwards, the user describes their business and you call spoken_create_site. \"Undo\" brings the old site back.",
    inputSchema: { type: "object", properties: {} },
    confirmation: confirm("Start over?", [say("This clears the whole website and goes back to the blank screen. Say “undo” to bring it back.")], "Clear the website"),
  },
  {
    name: "spoken_show_site", op: "show", title: "Describe the website",
    description: "Read the current Spoken website: business details, theme, and every section in order with its items. Use before editing when you're unsure what's on the page, or when the user asks what's on their site.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_add_section", op: "add_section", title: "Add a section",
    description: "Add a feature or section to the Spoken website: banner (one-line announcement bar like \"Closed Monday\"), about, menu (also services, pricing, classes), gallery, reviews, hours (opening hours table), map (Google Maps with directions), call (click-to-call button that dials the business), contact (phone and email card), form (contact form with name, email and message fields that send messages to the owner's inbox), or video (needs an uploaded video; prefer spoken_add_my_video). Pass phone/email/address if the user says them. For a time-limited banner (\"2-for-1 croissants until Sunday\"), pass until so it takes itself down.",
    inputSchema: { type: "object", properties: {
      type: { type: "string", description: "announcement (banner), about, menu (services/pricing), gallery, testimonials (reviews), hours, map (Google Maps), call (click-to-call), form (contact form), contact, or hero." },
      phone: { type: "string", description: "Business phone number, if the user said it." },
      email: { type: "string", description: "Business email, if the user said it." },
      address: { type: "string", description: "Street address for the map, if the user said it." },
      position: { type: "string", description: "Where: top, bottom, after <section>, before <section>. Omit for the natural spot." },
      heading: { type: "string", description: "Heading, if the user gave one." },
      body: { type: "string", description: "Body text (for a banner, the announcement text). Write it in the business's voice." },
      items: { type: "array", description: "For menu/services: items with name, description, price. For reviews: quote and author.", items: { type: "object", properties: { name: { type: "string" }, description: { type: "string" }, price: { type: "string" }, quote: { type: "string" }, author: { type: "string" } } } },
      image_query: { type: "string", description: "For header/about: a photo subject like coffee, bread, flowers." },
      page: { type: "string", description: "Only if the user wants it on a separate page: the page name (e.g. \"Menu\", \"Our story\"), or \"own\" to name it after the section. Omit to add it to the home page." },
      until: { type: "string", description: "Banners only: when the banner should disappear on its own, as a date YYYY-MM-DD (shows through the end of that day) or an ISO date-time. Work out the real date from what the user says (\"until Sunday\", \"for the weekend\", \"this week only\")." },
    }, required: ["type"] },
  },
  {
    name: "spoken_remove_section", op: "remove_section", title: "Remove a section",
    description: "Remove one section from the Spoken website. To clear the whole site, use spoken_start_over instead.",
    inputSchema: { type: "object", properties: { section: SECTION }, required: ["section"] },
  },
  {
    name: "spoken_edit_text", op: "edit_section", title: "Change text",
    description: "Change the heading, subheading, body text or button label of one section of the Spoken website. Write new copy yourself when the user asks for a style (\"make the about section funnier\", \"shorter headline\"). Also changes when a banner ends (\"keep the sale banner up till next Friday\").",
    inputSchema: { type: "object", properties: {
      section: SECTION,
      heading: { type: "string" }, subheading: { type: "string" },
      body: { type: "string", description: "Body text; for a banner, the announcement text." },
      button: { type: "string", description: "Button label." },
      button_link: { type: "string", description: "Where the button goes: a page name (\"Let's Talk\"), a section (\"menu\", \"contact form\"), a web address, or \"default\"." },
      until: { type: "string", description: "Banners only: new end date (YYYY-MM-DD or ISO date-time), or \"none\" to keep the banner up for good." },
    }, required: ["section"] },
  },
  {
    name: "spoken_set_items", op: "set_items", title: "Set menu or reviews",
    description: "Replace or add to the items in the menu/services/pricing section, or the reviews section, of the Spoken website (\"Add a cinnamon bun for $4\", \"Our services are cuts, colour and blowouts\").",
    inputSchema: { type: "object", properties: {
      section: { type: "string", description: "menu (default) or reviews." },
      mode: { type: "string", enum: ["replace", "append"], description: "append to add items, replace to set the whole list." },
      items: { type: "array", items: { type: "object", properties: { name: { type: "string" }, description: { type: "string" }, price: { type: "string", description: "As shown, e.g. $4.50" }, quote: { type: "string" }, author: { type: "string" } } } },
    }, required: ["items"] },
  },
  {
    name: "spoken_edit_item", op: "edit_item", title: "Change one item",
    description: "Change or remove one item in the menu/services list or reviews of the Spoken website, such as a price change (\"croissants are $5 now\") or removing a dish.",
    inputSchema: { type: "object", properties: {
      item: { type: "string", description: "Which item, as the user said it (\"croissant\")." },
      section: { type: "string", description: "menu (default) or reviews." },
      name: { type: "string" }, description: { type: "string" }, price: { type: "string" },
      remove: { type: "boolean", description: "true to delete the item." },
    }, required: ["item"] },
  },
  {
    name: "spoken_adjust_prices", op: "adjust_prices", title: "Change many prices at once",
    description: "Raise or lower many prices on the Spoken website in one go, in the menu/services list and/or the shop: \"raise all prices 5%\", \"take a dollar off every drink\", \"shop prices down 10% for the sale\". Labels without a number (\"MP\", \"Free\") are left alone; \"from $120\" or \"$40/wk\" keep their wording. For one item, use spoken_edit_item or spoken_edit_product instead.",
    inputSchema: { type: "object", properties: {
      percent: { type: "number", description: "Percent change: 5 for up 5%, -10 for down 10%." },
      amount: { type: "string", description: "Instead of percent, a dollar change: \"1\" for $1 more, \"-0.50\" for 50 cents less." },
      scope: { type: "string", enum: ["all", "menu", "shop"], description: "Which prices: all (default), only the menu/services list, or only shop products." },
      items: { type: "array", items: { type: "string" }, description: "Only these items (words from their names, e.g. [\"latte\", \"flat white\"]). Omit for every item." },
      round_to: { type: "number", description: "Round new prices to this step, e.g. 0.25 or 1. Default: to the cent." },
    } },
  },
  {
    name: "spoken_set_theme", op: "set_theme", title: "Change the look",
    description: "Change the whole look of the Spoken website: colours, fonts and style. Picking a theme clears custom colours. For a specific colour, use spoken_set_colors instead. Map moods to a theme: warm (cozy, rustic), fresh (green, natural), bold (dark, modern, edgy), elegant (classy, luxury), playful (fun, cute, pink), minimal (clean, simple), ocean (blue, calm, medical).",
    inputSchema: { type: "object", properties: { theme: { type: "string", enum: THEME_ENUM } }, required: ["theme"] },
  },
  {
    name: "spoken_set_colors", op: "set_colors", title: "Change colours",
    description: "Set any custom colour on the Spoken website: the accent (buttons, prices, banner, highlights), the background, and/or the text. Use for any specific colour request (\"make it navy\", \"sage green buttons\", \"black background\"). Convert colour names to hex codes yourself, choosing a tasteful shade. Changing only the background picks readable text automatically. Use reset to go back to the theme's colours.",
    inputSchema: { type: "object", properties: {
      accent: { type: "string", description: "Hex code like #1F2A44." },
      background: { type: "string", description: "Hex code for the page background." },
      text: { type: "string", description: "Hex code for body text. Usually omit." },
      reset: { type: "boolean", description: "true to remove custom colours." },
    } },
  },
  {
    name: "spoken_set_animation", op: "set_animation", title: "Animations",
    description: "Turn motion effects on the Spoken website on or off. subtle: sections fade in as visitors scroll, gentle hover effects. lively: sections glide in, the header photo slowly zooms with parallax, a banner scrolls like a ticker, photos zoom on hover. none: no effects. Use for \"make the site feel more alive\", \"add some animations\", \"tone it down\", \"stop the animations\".",
    inputSchema: { type: "object", properties: { style: { type: "string", enum: ["none", "subtle", "lively"] } }, required: ["style"] },
  },
  {
    name: "spoken_add_scene", op: "set_scene", title: "Animated scene",
    description: "Add, swap or remove an animated illustrated scene on the Spoken website. Scenes: road (cars driving both ways past a city skyline), sky (planes and clouds), coffee (steaming cups), petals (falling petals), bubbles (rising bubbles), waves (rolling waves), sparkles (twinkling stars). Placement header puts it along the bottom of the header photo; placement section adds it as its own strip between sections. Use scene none to remove. Pick the scene that fits the business if the user is vague (\"add something animated\").",
    inputSchema: { type: "object", properties: {
      scene: { type: "string", enum: ["road", "sky", "coffee", "petals", "bubbles", "waves", "sparkles", "none"] },
      placement: { type: "string", enum: ["header", "section"], description: "header (default) or its own section strip." },
      position: { type: "string", description: "For a section strip: top, bottom, after <section>, before <section>." },
      caption: { type: "string", description: "Optional short caption shown above a section strip." },
    }, required: ["scene"] },
  },
  {
    name: "spoken_style_text", op: "set_text_style", title: "Text colour and font",
    description: "Change the colour and/or font of text in one section of the Spoken website, or the whole site: e.g. \"make the Ember & Bean title green\", \"change the font to Times New Roman\", \"make the menu descriptions grey\", \"use Playfair Display for all headings\". The main title on the landing page is the header's heading. Colours: give a hex code (convert names yourself). Fonts: any Google Font name or a standard font (Times New Roman, Georgia, Arial, Helvetica, Courier New, Verdana, Garamond, Palatino). For site-wide accent/background colours use spoken_set_colors instead.",
    inputSchema: { type: "object", properties: {
      section: { type: "string", description: "Which section (header = the landing page title), or \"site\" for all text. Default header." },
      target: { type: "string", enum: ["heading", "body", "all"], description: "heading (titles, default), body (paragraphs), or all." },
      color: { type: "string", description: "Hex code like #2E7D32." },
      font: { type: "string", description: "Font name, e.g. Times New Roman." },
      reset: { type: "boolean", description: "true to go back to the theme's text style." },
    } },
  },
  {
    name: "spoken_align", op: "set_layout", title: "Align and position",
    description: "Change the alignment or placement of a section's text on the Spoken website: align left, centre or right (\"right-align the Ember & Bean title\", \"centre the menu\"); move the header text to the top, middle or bottom of the photo; or put the photo/map/form on the left or right side in the About, Map and Contact form sections. The landing page title is the header.",
    inputSchema: { type: "object", properties: {
      section: { type: "string", description: "Which section (header, about, menu, reviews…). Default header." },
      align: { type: "string", enum: ["left", "center", "right", "reset"] },
      vertical: { type: "string", enum: ["top", "middle", "bottom"], description: "Header only: where the text sits on the photo." },
      media_side: { type: "string", enum: ["left", "right"], description: "About/Map/Form: which side the photo, map or form goes." },
    } },
  },
  {
    name: "spoken_add_page", op: "add_page", title: "Add a page",
    description: "Create a new, separate page on the Spoken website directly, even with nothing on it yet (a blank page with just its title), e.g. \"add a blank page called Let's Talk\", \"make a new Careers page\". It gets a link in the site's top bar. Set link_button to make the header's main button open it. Afterwards, add sections to it with spoken_add_section (page = the page name) or move existing ones with spoken_set_page.",
    inputSchema: { type: "object", properties: {
      name: { type: "string", description: "The page name as the owner said it, e.g. Let's Talk." },
      link_button: { type: "boolean", description: "true to make the header's main button open this page." },
      button_label: { type: "string", description: "Optional new label for that button." },
    }, required: ["name"] },
  },
  {
    name: "spoken_remove_page", op: "remove_page", title: "Remove a page",
    description: "Remove a separate page from the Spoken website; any sections on it move back to the home page.",
    inputSchema: { type: "object", properties: { page: { type: "string" } }, required: ["page"] },
  },
  {
    name: "spoken_order_menu", op: "set_menu_order", title: "Reorder the menu",
    description: "Change the order of the entries in the Spoken website's top menu bar (page links and section links, e.g. Home, Features, Contact, Let's Talk). Either move one entry (item + position: first/left, last/far right, before X, after X) or give the full order. Use for \"put Let's Talk at the far right of the menu\", \"move Contact before Features\", \"order the menu Home, Features, Contact, Let's Talk\".",
    inputSchema: { type: "object", properties: {
      item: { type: "string", description: "The menu entry to move, as shown (e.g. Let's Talk)." },
      position: { type: "string", description: "first, last, before <entry>, after <entry>, or a number." },
      order: { type: "array", items: { type: "string" }, description: "The full order, left to right." },
    } },
  },
  {
    name: "spoken_set_page", op: "set_page", title: "Move to its own page",
    description: "Put a section of the Spoken website on its own separate page (the site gets page links in its top bar, and the published site gets a link per page), or move it back to the home page. Use for \"put the menu on a separate page\", \"make a separate page for the shop\", \"move our story to an About page\", \"bring the menu back to the main page\". Several sections can share a page by giving the same page name. To ADD a new section on its own page, use spoken_add_section with page. To create an empty page, use spoken_add_page.",
    inputSchema: { type: "object", properties: {
      section: { type: "string", description: "Which section (menu, shop, about, gallery, reviews, map, hours, contact form…)." },
      page: { type: "string", description: "Page name, \"own\" to name it after the section, or \"home\" to move it back." },
    }, required: ["section", "page"] },
  },
  {
    name: "spoken_resize", op: "set_size", title: "Resize",
    description: "Make one section of the Spoken website, or the whole site, bigger or smaller: its text, spacing and (for the header) height. Use for \"make the reviews a little smaller\", \"zoom in on the header\", \"make the landing page bigger\" (the landing page = the header), \"make everything a bit smaller\", \"reset the size\". Call once per section.",
    inputSchema: { type: "object", properties: {
      section: { type: "string", description: "Which section (header, reviews, menu, shop…), \"that\" for the last one changed, or \"site\" for the whole site." },
      size: { type: "string", description: "bigger, smaller, a little bigger, a little smaller, much bigger, much smaller, a percentage like 120%, or reset." },
    }, required: ["section", "size"] },
  },
  {
    name: "spoken_move_section", op: "move_section", title: "Move a section",
    description: "Move a section of the Spoken website up, down, to the top or bottom, or before/after another section.",
    inputSchema: { type: "object", properties: {
      section: SECTION,
      position: { type: "string", description: "up, down, top, bottom, \"after menu\", \"before reviews\"." },
    }, required: ["section", "position"] },
  },
  {
    name: "spoken_set_photo", op: "set_image", title: "Change a photo",
    description: "Swap the photo in the header or about section, or the gallery photos, on the Spoken website. For the owner's own uploaded photos, pass query \"my photo\" (newest upload) or words from the photo's name. For a file on this Mac, use spoken_add_my_photo. Stock subjects include bakery, bread, croissant, cupcakes, cookies, coffee, cafe, restaurant, pizza, salad, dessert, flowers, garden, salon, hair, barber, gym, fitness, yoga, dental, office, team, shop, cleaning, construction, dog, pets.",
    inputSchema: { type: "object", properties: {
      section: { type: "string", description: "header (default), about, or gallery." },
      query: { type: "string", description: "What the photo should show, e.g. coffee, croissant, flowers." },
    }, required: ["query"] },
  },
  {
    name: "spoken_add_my_photo", op: "photo_file", title: "Use my own photo",
    description: "Upload one of the owner's own photos from this Mac to the Spoken website: the header, the About section, or the gallery (a gallery or About section is created if the site doesn't have one yet). Use for \"use the photo I just downloaded\", \"put the newest picture on my desktop in the header\", \"use patio.jpg from Downloads\", or a file the user dropped into this conversation (pass its full path). Without a path, it takes the newest image in the folder, or the newest whose name contains `name`. iPhone HEIC photos are converted automatically.",
    inputSchema: { type: "object", properties: {
      path: { type: "string", description: "Full path to the image, if known (e.g. a file the user dragged in)." },
      folder: { type: "string", enum: ["downloads", "desktop", "pictures"], description: "Where to look when no path is given. Default downloads." },
      name: { type: "string", description: "Part of the file name to look for, e.g. patio." },
      section: { type: "string", description: "header (default), about, or gallery." },
      product: { type: "string", description: "Instead of a section: the shop product this photo is for (its name)." },
    } },
  },
  {
    name: "spoken_add_my_video", op: "video_file", title: "Use my own video",
    description: "Upload one of the owner's own videos (MP4, or MOV from an iPhone, converted automatically) from this Mac to the Spoken website. placement header: plays silently on loop behind the header, like a trailer. placement section: a video player section (\"see us in action\"). Use for \"use the newest video in my Downloads as the header\", \"add my trailer video\", or a video file dropped into this conversation (pass its full path). Without a path, takes the newest video in the folder, or the newest whose name contains `name`.",
    inputSchema: { type: "object", properties: {
      path: { type: "string", description: "Full path to the video, if known." },
      folder: { type: "string", enum: ["downloads", "desktop", "movies"], description: "Where to look when no path is given. Default downloads." },
      name: { type: "string", description: "Part of the file name to look for." },
      placement: { type: "string", enum: ["header", "section"], description: "header (default) or a video player section." },
    } },
  },
  {
    name: "spoken_use_video", op: "set_video", title: "Place or remove a video",
    description: "Place a video the owner already uploaded to Spoken (in the header background or a video section), or remove a video. Use query \"my latest video\" or words from its name. For a file on this Mac, use spoken_add_my_video instead.",
    inputSchema: { type: "object", properties: {
      query: { type: "string", description: "Which uploaded video: \"my latest video\" or words from its name." },
      placement: { type: "string", enum: ["header", "section"] },
      heading: { type: "string", description: "Heading above a video section." },
      remove: { type: "boolean", description: "true to remove the video from that placement." },
    } },
  },
  {
    name: "spoken_add_product", op: "add_product", title: "Add a product",
    description: "Add a product for sale to the Spoken website's shop (creates the Shop section the first time). Each product has a name, price, short description and photo, and visitors can add it to a cart and check out on a separate checkout page (test-mode payment) with an emailed receipt. Write a short appealing description if the user doesn't give one. For the owner's own photo, pass image_query \"my photo\" or words from the uploaded photo's name, or afterwards use spoken_add_my_photo with product.",
    inputSchema: { type: "object", properties: {
      name: { type: "string" }, price: { type: "string", description: "Like \"$9\" or \"12.50\"." },
      description: { type: "string" },
      image_query: { type: "string", description: "Photo: \"my photo\" / an uploaded photo's name, or a stock subject like bread, coffee, flowers." },
    }, required: ["name", "price"] },
  },
  {
    name: "spoken_edit_product", op: "edit_product", title: "Change a product",
    description: "Change or remove a product in the Spoken shop: its name, price, description or photo (\"the sourdough is $10 now\", \"remove the cookies\").",
    inputSchema: { type: "object", properties: {
      product: { type: "string", description: "Which product, as the user said it." },
      name: { type: "string" }, price: { type: "string" }, description: { type: "string" },
      image_query: { type: "string", description: "New photo: \"my photo\" or a stock subject." },
      remove: { type: "boolean" },
    }, required: ["product"] },
  },
  {
    name: "spoken_read_orders", op: "orders", title: "Read orders",
    description: "Read the shop's orders (order number, customer, items, total, whether the confirmation email was sent), newest first, plus total sales. Use for \"any new orders?\", \"how much have we sold?\".",
    inputSchema: { type: "object", properties: { limit: { type: "number" } } },
  },
  {
    name: "spoken_read_messages", op: "messages", title: "Read messages",
    description: "Read the messages visitors sent through the website's contact form (name, email, message, time), newest first. Use for \"do I have any new messages?\", \"read my messages\", \"who contacted us?\".",
    inputSchema: { type: "object", properties: { limit: { type: "number", description: "How many to read, default 5." } } },
  },
  {
    name: "spoken_update_business", op: "update_business", title: "Update business details",
    description: "Update the business details on the Spoken website: name, tagline, phone, email, street address or city.",
    inputSchema: { type: "object", properties: {
      name: { type: "string" }, tagline: { type: "string" }, phone: { type: "string" },
      email: { type: "string" }, address: { type: "string", description: "Full street address." }, city: { type: "string" },
    } },
  },
  {
    name: "spoken_set_hours", op: "set_hours", title: "Set opening hours",
    description: "Set opening hours on the Spoken website for one or more days (\"we're open Sundays 10 to 4\", \"closed Mondays\", \"weekdays 7am to 7pm\").",
    inputSchema: { type: "object", properties: {
      days: { type: "array", items: { type: "string" }, description: "Day names, or weekdays, weekends, every day." },
      hours: { type: "string", description: "Like \"10am – 4pm\", or \"closed\"." },
    }, required: ["days", "hours"] },
  },
  {
    name: "spoken_save_version", op: "save_version", title: "Save a version",
    description: "Save the whole Spoken website as it is now as a numbered version (v1, v2, …), optionally with a name (\"save this as Airplane website\", \"save this version\"). The owner can return to it later. Starting over or building a new site autosaves the old one too.",
    inputSchema: { type: "object", properties: { name: { type: "string", description: "Optional name, e.g. Airplane website. Defaults to the business name." } } },
  },
  {
    name: "spoken_open_version", op: "load_version", title: "Go back to a version",
    description: "Switch the Spoken website to a saved version: by number (\"v1\", \"version 3\"), by name (\"the airplane website\"), or \"latest\" / \"first\". The current site is kept in undo history, so \"undo\" returns to it. Call spoken_list_versions first if unsure which exist.",
    inputSchema: { type: "object", properties: { version: { type: "string" } }, required: ["version"] },
  },
  {
    name: "spoken_list_versions", op: "list_versions", title: "List versions",
    description: "List the saved versions of the Spoken website (number, name, time).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_show_options", op: "show_options", title: "Show options side by side",
    description: "Show the owner several versions of the Spoken website side by side so they can compare before choosing: themes, colour schemes, header headlines, or header photos. Use for \"show me some options\", \"what would it look like in each theme?\", \"try a few colours\", \"give me three headlines\", \"show me other photos for the top\". Nothing changes until they pick one with spoken_choose_option. For colours and headlines, write 2-4 good options yourself.",
    inputSchema: { type: "object", properties: {
      kind: { type: "string", enum: ["theme", "colors", "headline", "photo"] },
      options: { type: "array", description: "theme: theme names (omit to show all 7). colors: {accent, background?, label}. headline: {heading, subheading?}. photo: {query} per photo (omit and use query to get several of one subject).", items: { type: "object", properties: {
        theme: { type: "string" }, accent: { type: "string", description: "Hex code" }, background: { type: "string", description: "Hex code" }, label: { type: "string", description: "Short name, e.g. Navy & gold" },
        heading: { type: "string" }, subheading: { type: "string" }, query: { type: "string" } } } },
      query: { type: "string", description: "photo: one subject to show several photos of, e.g. croissant." },
    }, required: ["kind"] },
  },
  {
    name: "spoken_choose_option", op: "choose_option", title: "Pick an option",
    description: "Pick one of the options shown side by side on the Spoken website and apply it (\"the second one\", \"number 3\", \"the elegant one\", \"the last one\"), or close them and keep the site as it is (\"none\", \"keep what I have\").",
    inputSchema: { type: "object", properties: { choice: { type: "string", description: "A number, ordinal, the option's name, or none." } }, required: ["choice"] },
  },
  {
    name: "spoken_review_site", op: "review", title: "Check my website",
    description: "Look over the Spoken website the way a customer would and say how ready it is (a score out of 100) and the three changes that would help most, each with a sentence the owner can simply say to do it. Also mentions what's going well (visits, messages, orders). Use for \"how's my website looking?\", \"what should I add next?\", \"is my site ready?\", \"read me my site\". Offer to make the first suggestion.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_check_accessibility", op: "a11y", title: "Check accessibility",
    description: "Check how accessible the Spoken website is for people with low vision, colour blindness, screen readers, keyboard-only use or motion sensitivity: text and button contrast against WCAG AA (4.5:1), photo descriptions, motion, ways to get in touch, the visitor accessibility button. Returns a score, what already passes, and fixes with a sentence to say for each. Use for \"is my site accessible?\", \"can people with poor eyesight read my site?\".",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_set_accessibility", op: "set_accessibility", title: "Accessibility settings",
    description: "Turn on (or off) a button on the Spoken website that lets visitors make text bigger, switch to high contrast and stop motion (remembered on their device), and/or make the site's text larger for everyone. Use for \"make my site more accessible\", \"add an accessibility button\", \"make the text bigger\", \"normal text size\".",
    inputSchema: { type: "object", properties: {
      visitor_controls: { type: "boolean", description: "true to show the visitor accessibility button, false to remove it." },
      text_size: { type: "string", enum: ["normal", "large", "larger"], description: "Base text size for everyone." },
    } },
  },
  {
    name: "spoken_describe_photo", op: "describe_photo", title: "Describe a photo",
    description: "Set what screen readers say for a photo on the Spoken website (alt text): \"describe the header photo as a fresh sourdough loaf on a wooden table\". Spoken fills in a general description automatically; this replaces it with the owner's words. Write a short, plain description of what the photo shows if the user only says what it is.",
    inputSchema: { type: "object", properties: {
      section: { type: "string", description: "header (default), about, or gallery." },
      photo_number: { type: "number", description: "For the gallery: which photo, 1 = first." },
      description: { type: "string", description: "What the photo shows, in one short sentence without \"image of\"." },
    }, required: ["description"] },
  },
  {
    name: "spoken_get_texts_to_translate", op: "texts", title: "Get text to translate",
    description: "Step 1 of adding another language to the Spoken website (\"add a Punjabi version\", \"make the site available in French\", \"update the Spanish version\"). Returns every piece of English text on the site as { key, text }: the owner's own text and the page's fixed labels (keys starting ui:). With code, returns only what that language is still missing. Then translate them yourself and call spoken_add_language.",
    inputSchema: { type: "object", properties: { code: { type: "string", description: "Language code (pa, fr, es, zh, ar, hi, ur, tl…) to get only what's missing for it." } } },
  },
  {
    name: "spoken_add_language", op: "add_language", title: "Add a language",
    description: "Step 2 of adding another language: send the translations of the texts from spoken_get_texts_to_translate. Translate every text naturally for local customers, keep the same key, keep prices, phone numbers, emails and the business name unchanged, and keep arrows/symbols. Visitors then get a language switch at the top of the site; right-to-left languages (Arabic, Urdu, Persian, Hebrew) display right-to-left. Can be called again to fill in or correct texts.",
    inputSchema: { type: "object", properties: {
      language: { type: "string", description: "Language name in English, e.g. Punjabi." },
      code: { type: "string", description: "Language code, e.g. pa, fr, es, zh, ar, hi, ur, tl." },
      label: { type: "string", description: "The language's own name as shown on the switch, e.g. ਪੰਜਾਬੀ, Français, Español." },
      texts: { type: "array", description: "Every key from spoken_get_texts_to_translate with its translation.", items: { type: "object", properties: { key: { type: "string" }, text: { type: "string" } }, required: ["key", "text"] } },
    }, required: ["language", "code", "texts"] },
  },
  {
    name: "spoken_remove_language", op: "remove_language", title: "Remove a language",
    description: "Remove a translated version of the Spoken website (\"remove the French version\").",
    inputSchema: { type: "object", properties: { language: { type: "string" }, code: { type: "string" } } },
    confirmation: confirm("Remove a language", [say("Visitors will no longer be able to read the site in {{language}}.")], "Remove {{language}}"),
  },
  {
    name: "spoken_read_stats", op: "stats", title: "Visitor stats",
    description: "How the published website is doing: visits, taps on the call button and taps on Get directions, for today, the last 7 days and all time, plus a per-day list. Use for \"how many people visited this week?\", \"did anyone call from the site?\", \"how's my website doing?\". Counts only start once the site is published.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_list_changes", op: "history", title: "Recent changes",
    description: "List the most recent changes to the Spoken website, newest first, with when each was made and what changed (steps_back 0 is now). Use when the user asks what changed today, or before spoken_go_back if they describe a version by what it had (\"before we changed the colours\").",
    inputSchema: { type: "object", properties: { limit: { type: "number", description: "How many versions, default 10." } } },
  },
  {
    name: "spoken_go_back", op: "go_back", title: "Go back to an earlier version",
    description: "Restore the whole Spoken website to how it looked at an earlier time or several changes ago: \"go back to how it looked this morning\", \"undo the last 3 changes\", \"go back 20 minutes\". Give exactly one of time, minutes_ago or steps_back. It can itself be undone with spoken_undo. For just the last change, use spoken_undo. For a version the owner saved by name or number (\"v2\", \"the airplane website\"), use spoken_open_version instead.",
    inputSchema: { type: "object", properties: {
      time: { type: "string", description: "ISO date-time to go back to, worked out from what the user said (\"this morning\" -> today 09:00 local, with the UTC offset)." },
      minutes_ago: { type: "number" },
      steps_back: { type: "number", description: "How many changes back (from spoken_list_changes)." },
    } },
  },
  {
    name: "spoken_redo", op: "redo", title: "Redo",
    description: "Redo the change that was just undone on the Spoken website (\"redo\", \"put that back\", \"actually keep it\"). Can be repeated to step forward through several undone changes.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_undo", op: "undo", title: "Undo",
    description: "Undo the last change to the Spoken website.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_publish", op: "publish", title: "Publish the website",
    description: "Publish the Spoken website so it is live at a shareable link with a QR code.",
    inputSchema: { type: "object", properties: {} },
    confirmation: confirm("Publish the website?", [say("Anyone with the link or QR code will see the site as it is now.")], "Publish"),
  },
];
