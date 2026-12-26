import { defineConfig } from 'vite'

// npx vite --config test/room/light/vite.config.ts --port 6070
export default defineConfig({
  root: import.meta.dirname,
  publicDir: '../../../public',
  server: { host: '127.0.0.1', strictPort: true, hmr: false },
  cacheDir: '../../../dist/cache-light',
})
