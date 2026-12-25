import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { server } from './address'

// npx vite build --config test/board/vite.config.ts
// npx vite preview --config test/board/vite.config.ts
// With --host behind the second one, a phone on the same Wi-Fi can open it too.
export default defineConfig({
  root: import.meta.dirname,
  publicDir: '../../public',
  // Nothing of the real app's settings gets in here.
  envDir: false,
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(server),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('nobody'),
  },
  plugins: [react(), tailwindcss()],
  build: {
    // Not beside the real build, which goes into the Android app as a whole.
    outDir: 'dist',
  },
  preview: { host: '127.0.0.1', port: 5940, strictPort: true },
})
