import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// npx vite build --config test/look/vite.config.ts
export default defineConfig({
  root: import.meta.dirname,
  publicDir: '../../public',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../../dist/look-test',
    emptyOutDir: true,
    target: 'es2022',
  },
})
