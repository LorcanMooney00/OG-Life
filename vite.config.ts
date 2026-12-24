import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const site = env.VITE_SITE_URL?.replace(/\/$/, '')
  const manifestId = site ? `${site}/` : undefined

  return {
    build: {
      rolldownOptions: {
        output: {
          // Keep the database client cached across UI-only releases.
          codeSplitting: {
            // Libraries change far less often than the app, so an update
            // doesn't make every device download them again.
            groups: [
              {
                name: 'supabase',
                test: /node_modules[\\/]@supabase[\\/]/,
                priority: 2,
              },
              // Only fetched to write in the Notes book.
              {
                name: 'writing',
                test: /node_modules[\\/](prosemirror-|rope-sequence|orderedmap|w3c-keyname)/,
                priority: 2,
              },
              { name: 'vendor', test: /node_modules[\\/]/, priority: 1 },
            ],
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'OG Life',
          short_name: 'OG Life',
          description:
            'A shared calendar, shopping list, notes and reminders for two.',
          ...(manifestId ? { id: manifestId } : {}),
          theme_color: '#f3eddf',
          background_color: '#f3eddf',
          display: 'fullscreen',
          display_override: ['fullscreen', 'standalone'],
          orientation: 'portrait-primary',
          scope: '/',
          start_url: '/',
          lang: 'en',
          dir: 'ltr',
          prefer_related_applications: false,
          categories: ['lifestyle', 'productivity'],
          shortcuts: [
            { name: 'Quick add', url: '/app?add=1' },
            { name: 'Agenda', url: '/app?screen=calendar&page=agenda' },
            { name: 'Calendar', url: '/app?screen=calendar' },
            { name: 'Shopping list', url: '/app?screen=shopping' },
            {
              name: 'Home',
              short_name: 'Home',
              url: '/app',
              icons: [
                {
                  src: 'pwa-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
          ],
          icons: [
            {
              src: 'pwa-192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'pwa-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,webp,svg,woff2}'],
          navigateFallback: '/index.html',
        },
      }),
    ],
  }
})
