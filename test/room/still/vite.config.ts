import { defineConfig } from 'vite'

export default defineConfig({
  root: import.meta.dirname,
  publicDir: '../../../public',
  cacheDir: process.env.VITE_CACHE,
  server: {
    host: '127.0.0.1',
    port: Number(process.env.PORT ?? 6112),
    strictPort: true,
    hmr: false,
  },
})
