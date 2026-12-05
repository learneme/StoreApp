import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [react()],

  base: '/static/articles/',

  server: {
    host: '127.0.0.1',
    port: 5176,
    proxy: {
      '/store': 'http://127.0.0.1:8000',
      '/stock': 'http://127.0.0.1:8000',
      '/formations': 'http://127.0.0.1:8000',
      '/courses': 'http://127.0.0.1:8000',
      '/articles': 'http://127.0.0.1:8000',
      '/management': 'http://127.0.0.1:8000',
      '/admin': 'http://127.0.0.1:8000',
      '/api': 'http://127.0.0.1:8000',
      '/media': 'http://127.0.0.1:8000',
    },
  },

  build: {
    outDir: '../../articles/static/articles',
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
