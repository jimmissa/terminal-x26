// Writes voiceos.integration.json from tools.mjs so the manifest and the server never disagree.
// Run: node build-manifest.mjs
import fs from "node:fs";
import { TOOLS } from "./tools.mjs";

const manifest = {
  schemaVersion: 1,
  id: "com.terminalx26.spoken",
  version: "0.4.0",
  name: "Spoken",
  summary: "Build and edit your business website by voice, and watch it update live.",
  description: "Describe your business and Spoken builds its website. Then change anything by talking: text, prices, hours, photos, sections and the whole look. Every change appears instantly in the Spoken editor. Publish to get a shareable link.",
  categories: ["Productivity"],
  supportedPlatforms: ["darwin"],
  publisher: { id: "terminalx26", name: "Terminal X26 team" },
  runtime: { kind: "local-mcp", command: "bun", args: ["server.ts"] },
  asr: { vocabulary: ["Spoken", "website", "banner", "header", "gallery", "testimonials"] },
  // SPOKEN_NO_CONFIRM=1 node build-manifest.mjs leaves out the confirmation cards (e.g. if a VoiceOS version rejects them).
  tools: TOOLS.map(({ name, title, description, inputSchema, confirmation }) => ({ name, title, description, inputSchema, ...(confirmation && !process.env.SPOKEN_NO_CONFIRM ? { confirmation } : {}) })),
};
fs.writeFileSync(new URL("./voiceos.integration.json", import.meta.url), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Wrote voiceos.integration.json with ${manifest.tools.length} tools`);
