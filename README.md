# Spoken — build your website by talking

Terminal X26 hackathon (Toronto, Nov 28 2026). Prompt: *build a web app that integrates VoiceOS.*

A small-business owner talks to VoiceOS ("I run a bakery in Mississauga called Rise & Crumb, make me a website"), and their site builds itself live in the Spoken editor. They keep editing by voice — "make it more elegant", "croissants are $5 now", "we're open Sundays 10 to 4", "undo that", "publish it" — and every change appears in under a second.

## Run it

```sh
npm start            # web app at http://localhost:4426 (editor) and /live (site only)
```

No dependencies for the web app (plain Node 22+). Site data lives in `data/` (not committed).
Set `PUBLIC_URL` to a tunnel URL to make published links work off your network.

## Connect VoiceOS (Mac)

1. `cd voiceos-integration && npm install`
2. VoiceOS → Settings → Agent Mode → Integrations → **Install from folder** → choose `voiceos-integration/`.
3. With `npm start` running, say: "Build a website for my bakery, Rise & Crumb, in Mississauga."

If you change `voiceos-integration/tools.mjs`, run `node build-manifest.mjs` and reinstall/reload the integration.

## How it works

```
VoiceOS (speech → tool call) ──stdio──▶ voiceos-integration/server.ts (MCP, 39 tools)
                                              │ POST /api/op
                                              ▼
                                    server.mjs ── lib/ops.mjs (every edit) ── data/site.json (+ history for undo)
                                              │ Server-Sent Events on every change
                                              ▼
                                    public/ editor (live preview, voice activity, themes, publish + QR)
```

- `lib/ops.mjs` — all edit operations; loose references ("the menu", "that") resolve to sections.
- `lib/templates.mjs` — starter content per business type (bakery, cafe, barber, salon, gym, clinic…).
- `lib/photos.mjs` — 42 hand-checked Unsplash photos, searched by keyword.
- Own photos: drag onto the header/About/Gallery in the editor, drop on the "Your photos" panel, or say "use the newest photo in my Downloads for the header" (`spoken_add_my_photo`). For that voice route the VoiceOS tool server (running on the owner's Mac) reads the file and uploads it to the web app — the web app never reads the owner's disk, so it can be hosted anywhere. A gallery/About section is created if missing. Stored in `data/uploads/`; iPhone HEIC is converted to JPG with macOS `sips` (server-side; a hosted Linux server would need another converter).
- `public/render.mjs` — site JSON → HTML; 7 themes (warm, fresh, bold, elegant, playful, minimal, ocean). Shared by the editor and published pages.
- Owner tools by voice:
  - **Bulk prices**: "raise all prices 5%", "take a dollar off every drink", "shop prices down 10%" (`spoken_adjust_prices`). Keeps labels like "from $120" and "$40/wk"; leaves "MP" and "Free" alone.
  - **Banners that end on their own**: "2-for-1 croissants until Sunday" (`until` on `spoken_add_section` / `spoken_edit_text`). The banner hides itself after that day, on the editor and the published page.
  - **Go back in time**: "go back to how it looked this morning", "undo the last 3 changes" (`spoken_go_back`, `spoken_list_changes`; separate from named saves like "v2"). Keeps the last 200 versions; "undo" reverses a go-back.
  - **Visitor stats**: "how many people visited this week? did anyone call?" (`spoken_read_stats`). Counts visits to the published page plus taps on the call and Get directions buttons, per day, in `data/stats.json`. Bots and curl aren't counted.
  - **Google-ready pages**: every published page gets a search description, a link-preview card (title, description, header photo) and a schema.org LocalBusiness record with address, phone, opening hours and menu prices, so it can show up properly in Google Search and Maps.
  - **Other languages**: "add a Punjabi version" (`spoken_get_texts_to_translate` → VoiceOS translates → `spoken_add_language`). Visitors switch in the menu bar (`?lang=pa`); Arabic, Urdu, Persian and Hebrew display right-to-left.
  - **Website check**: "how's my website looking? what should I add next?" (`spoken_review_site`): a score out of 100 and the three changes that would help most, each with a sentence to say.
- Accessibility (`lib/a11y.mjs`): "is my site accessible?" (`spoken_check_accessibility`) measures text, small-text and button contrast against WCAG AA and checks photo descriptions, motion and ways to get in touch. "Turn on the accessibility button" / "make the text bigger" (`spoken_set_accessibility`) adds a button where visitors choose bigger text, high contrast or less motion (remembered on their device). Every photo gets a description automatically; "describe the header photo as…" (`spoken_describe_photo`) uses the owner's words. Pages have a skip link, a main landmark, visible keyboard focus, and stop animating for visitors who ask their device for less motion. The Elegant and Playful accents are slightly darker so button text passes 4.5:1.
- VoiceOS cards (`voiceos-integration/glance.mjs`): every tool returns a result card in VoiceOS's format (stats with a 7-day chart, before → after prices, orders, messages, recent changes, the live link), checked against VoiceOS's limits by `checkGlance`. Confirmation cards appear before building a new site, starting over, publishing and removing a language; build the manifest with `SPOKEN_NO_CONFIRM=1` to leave them out.
- VoiceOS's own AI writes the copy and fills the tool arguments, so Spoken needs no LLM API key.

## Try options side by side

"Show me it in each theme", "try a few colours", "give me three headlines", "show me other photos for the top" (`spoken_show_options`) open side-by-side previews over the editor: themes, colour schemes, header headlines (VoiceOS writes them) or header photos. "The second one", "the elegant one" or a click applies it (`spoken_choose_option`); "keep what I have", Esc, or any other change closes them. Previews are full copies of the site with one change applied (`lib/options.mjs`); they live in `data/options.json`, outside undo history, so only the pick is one undo step.

## Test without VoiceOS

```sh
curl -s localhost:4426/api/op -H 'content-type: application/json' \
  -d '{"op":"create_site","args":{"business_name":"Rise & Crumb","business_type":"bakery","city":"Mississauga"}}'
curl -s localhost:4426/api/op -H 'content-type: application/json' -d '{"op":"set_theme","args":{"theme":"elegant"}}'
curl -s localhost:4426/api/op -H 'content-type: application/json' -d '{"op":"reset"}'   # clear for a fresh demo
```
