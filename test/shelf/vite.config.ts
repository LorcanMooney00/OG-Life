import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// npx vite build --config test/shelf/vite.config.ts
export default defineConfig({
  root: import.meta.dirname,
  publicDir: '../../public',
  plugins: [tailwindcss()],
  build: {
    outDir: '../../dist/shelf-test',
    emptyOutDir: true,
    target: 'es2022',
  },
})
