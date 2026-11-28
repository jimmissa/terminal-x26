// One list of tools, used both to write voiceos.integration.json and by server.ts.
// `op` is the operation name in ../lib/ops.mjs (or undo/publish/show handled by the web app).

const SECTION = { type: "string", description: "Which section, as the user said it: header, banner, about, menu, services, prices, gallery, photos, reviews, hours, map, call button, contact. Use \"that\" for the section just changed." };
const THEME_ENUM = ["warm", "fresh", "bold", "elegant", "playful", "minimal", "ocean"];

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
  },
  {
    name: "spoken_start_over", op: "start_over", title: "Start over",
    description: "Wipe the Spoken website completely and return to the empty starting screen: no business, no header, nothing. Use for \"start over\", \"reset\", \"blank canvas\", \"clear everything\", \"from scratch\". Never remove sections one by one to clear the site. Afterwards, the user describes their business and you call spoken_create_site. \"Undo\" brings the old site back.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_show_site", op: "show", title: "Describe the website",
    description: "Read the current Spoken website: business details, theme, and every section in order with its items. Use before editing when you're unsure what's on the page, or when the user asks what's on their site.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_add_section", op: "add_section", title: "Add a section",
    description: "Add a feature or section to the Spoken website: banner (one-line announcement bar like \"Closed Monday\"), about, menu (also services, pricing, classes), gallery, reviews, hours (opening hours table), map (Google Maps with directions), call (click-to-call button that dials the business), contact (phone and email card), form (contact form with name, email and message fields that send messages to the owner's inbox), or video (needs an uploaded video; prefer spoken_add_my_video). Pass phone/email/address if the user says them.",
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
    }, required: ["type"] },
  },
  {
    name: "spoken_remove_section", op: "remove_section", title: "Remove a section",
    description: "Remove one section from the Spoken website. To clear the whole site, use spoken_start_over instead.",
    inputSchema: { type: "object", properties: { section: SECTION }, required: ["section"] },
  },
  {
    name: "spoken_edit_text", op: "edit_section", title: "Change text",
    description: "Change the heading, subheading, body text or button label of one section of the Spoken website. Write new copy yourself when the user asks for a style (\"make the about section funnier\", \"shorter headline\").",
    inputSchema: { type: "object", properties: {
      section: SECTION,
      heading: { type: "string" }, subheading: { type: "string" },
      body: { type: "string", description: "Body text; for a banner, the announcement text." },
      button: { type: "string", description: "Button label." },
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
    name: "spoken_undo", op: "undo", title: "Undo",
    description: "Undo the last change to the Spoken website.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spoken_publish", op: "publish", title: "Publish the website",
    description: "Publish the Spoken website so it is live at a shareable link with a QR code.",
    inputSchema: { type: "object", properties: {} },
  },
];
