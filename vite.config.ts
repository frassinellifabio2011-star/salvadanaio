import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // percorsi relativi: funziona sia in locale sia su GitHub Pages
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Salvadanaio',
        short_name: 'Salvadanaio',
        description: 'Le mie entrate e le mie uscite',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f6efe3',
        theme_color: '#f6efe3',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Segna una spesa', short_name: 'Spesa', url: './#/aggiungi' },
          { name: 'Segna un’entrata', short_name: 'Entrata', url: './#/aggiungi?tipo=in' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}'] },
    }),
  ],
})
