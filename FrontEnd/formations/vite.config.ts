import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [react()],

  server: {
    proxy: {
      "/formations/api": "http://127.0.0.1:8000",
      "/api/token": "http://127.0.0.1:8000",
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
