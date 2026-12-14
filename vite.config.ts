import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Keep in sync with "paths" in tsconfig.app.json
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Fixed ports so links/bookmarks stay stable; strictPort fails loudly instead
  // of silently picking another port when 5335 is taken.
  server: { port: 5335, strictPort: true, open: true },
  preview: { port: 5335, strictPort: true },
  build: {
    // The lazy three.js scene chunk is ~930 KB raw / ~250 KB gzip and is never
    // on the critical path (see docs/ARCHITECTURE.md, performance budget).
    // Budget is enforced on gzip size; this only silences Vite's raw-size warning.
    chunkSizeWarningLimit: 1000,
  },
})
