import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],

  server: {
    proxy: {
      "/formations/api": "http://127.0.0.1:8000",
      "/store/api": "http://127.0.0.1:8000",
      "/media": "http://127.0.0.1:8000",
    },
  },

  base: '/static/index/',

  build: {
    outDir: '../../index/static/index',
    emptyOutDir: true,

    rollupOptions: {
      output: {
        // Stable entry names: the Django template is generated once and does not
        // go stale when the bundle hash changes.
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
})
