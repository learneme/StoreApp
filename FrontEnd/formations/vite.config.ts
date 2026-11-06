import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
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
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
})