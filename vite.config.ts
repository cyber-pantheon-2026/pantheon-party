import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

/** Scan Game Artist emote WebPs at build/dev start so the HUD never requests a missing file (0 x 404). */
function scanEmoteFiles(): string[] {
  const root = path.resolve(__dirname, 'public/assets_v2/emotes');
  const out: string[] = [];
  try {
    for (const charDir of fs.readdirSync(root)) {
      const full = path.join(root, charDir);
      if (!fs.statSync(full).isDirectory()) continue;
      for (const f of fs.readdirSync(full)) {
        if (f.endsWith('.webp')) out.push(`${charDir}/${f}`);
      }
    }
  } catch {
    // emotes folder not present yet
  }
  return out.sort();
}

export default defineConfig({
  base: '/pantheon-party/',
  plugins: [react()],
  define: {
    __EMOTE_FILES__: JSON.stringify(scanEmoteFiles()),
  },
  server: {
    port: 5176,
  },
});
