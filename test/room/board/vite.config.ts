import { defineConfig } from 'vite'

// npx vite --config test/room/board/vite.config.ts
export default defineConfig({
  root: import.meta.dirname,
  publicDir: '../../../public',
  cacheDir: process.env.VITE_CACHE,
  server: { host: '127.0.0.1', port: 6080, strictPort: true, hmr: false },
})
