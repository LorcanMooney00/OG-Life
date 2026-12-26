import { defineConfig } from 'vite'

// npx vite --config test/room/pens/vite.config.ts --port 6085
export default defineConfig({
  root: import.meta.dirname,
  publicDir: '../../../public',
  // The fonts may be in a folder that this one only links to.
  server: { strictPort: true, hmr: false, fs: { strict: false } },
  cacheDir: '../../../dist/cache-pens',
})
