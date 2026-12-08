import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [react()],

  server: {
    proxy: {
      "/formations": "http://127.0.0.1:8000",
      "/api": "http://127.0.0.1:8000",
      "/admin": "http://127.0.0.1:8000",
      "/stock": "http://127.0.0.1:8000",
      "/store": "http://127.0.0.1:8000",
      "/management": "http://127.0.0.1:8000",
      "/articles": "http://127.0.0.1:8000",
      "/courses": "http://127.0.0.1:8000",
      "/media": "http://127.0.0.1:8000",
    },
  },

  base: '/static/formations/',

  build: {
    outDir: '../../formations/static/formations',
    emptyOutDir: true,

    rollupOptions: {
      output: {
        // Keep the entry names stable so the Django template does not go stale
        // every time the bundle hash changes. Chunks stay hashed for caching.
        entryFileNames: 'assets/app-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
})
