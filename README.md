# Spoken — build your website by talking

Terminal X26 hackathon (Toronto, Nov 28 2026). Prompt: *build a web app that integrates VoiceOS.*

A small-business owner talks to VoiceOS ("I run a bakery in Mississauga called Rise & Crumb, make me a website"), and their site builds itself live in the Spoken editor. They keep editing by voice — "make it more elegant", "croissants are $5 now", "we're open Sundays 10 to 4", "undo that", "publish it" — and every change appears in under a second.

## Run it

```sh
npm start            # web app at http://localhost:4426 (editor) and /live (site only)
```

Plain Node 22+. Run `npm install` once for the optional Claude answers (see the visitor assistant below); without it everything else still works. Site data lives in `data/` (not committed).
Set `PUBLIC_URL` to a tunnel URL to make published links work off your network.

## Connect VoiceOS (Mac)

1. `cd voiceos-integration && npm install`
2. VoiceOS → Settings → Agent Mode → Integrations → **Install from folder** → choose `voiceos-integration/`.
3. With `npm start` running, say: "Build a website for my bakery, Rise & Crumb, in Mississauga."

If you change `voiceos-integration/tools.mjs`, run `node build-manifest.mjs` and reinstall/reload the integration.

## How it works

```
VoiceOS (speech → tool call) ──stdio──▶ voiceos-integration/server.ts (MCP, 30 tools)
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
- VoiceOS's own AI writes the copy and fills the tool arguments, so Spoken needs no LLM API key.

## Visitor voice assistant

Say "let customers ask questions by voice" (`spoken_set_assistant`). The site gets an **Ask us** mic button: a visitor asks "are you open Sunday?" or "how much is a croissant?" and the site answers out loud from its own hours, menu, products, address and contact details.

- Listening and speaking use the browser's Web Speech API (Chrome, Safari, Edge). Where it isn't available (Firefox) the visitor types instead.
- Answers come from `POST /api/ask` (`lib/assistant.mjs`). With `ANTHROPIC_API_KEY` in `.env`, Claude (`claude-opus-5-5`, low effort) writes the answer, told to use only the site's facts. Without a key, or if Claude fails or is slow, a rule-based answerer handles hours ("open now?", "what time do you close Friday"), prices, location, phone, email and ordering. Questions it can't answer get the phone number or contact form.
- Every question shows live in the editor's **Visitor questions** panel, flagged when it couldn't be answered. The owner can ask VoiceOS "what are customers asking?" (`spoken_read_questions`). Unanswered questions are a to-do list for the site.
- **The mic needs HTTPS** (or localhost). On a phone, the `http://<LAN-IP>` link only gets the typing box. For phone demos, run a tunnel (e.g. `cloudflared tunnel --url http://localhost:4426`) and set `PUBLIC_URL` to its https address.
- Limited to 20 questions a minute per visitor address.

## Test without VoiceOS

```sh
curl -s localhost:4426/api/op -H 'content-type: application/json' \
  -d '{"op":"create_site","args":{"business_name":"Rise & Crumb","business_type":"bakery","city":"Mississauga"}}'
curl -s localhost:4426/api/op -H 'content-type: application/json' -d '{"op":"set_theme","args":{"theme":"elegant"}}'
curl -s localhost:4426/api/op -H 'content-type: application/json' -d '{"op":"set_assistant","args":{"enabled":true}}'
curl -s localhost:4426/api/ask -H 'content-type: application/json' -d '{"question":"are you open sunday?"}'
curl -s localhost:4426/api/op -H 'content-type: application/json' -d '{"op":"reset"}'   # clear for a fresh demo
```
