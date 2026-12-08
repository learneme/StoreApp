import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [react()],

  base: '/static/stock/',
  server: {
    proxy: Object.fromEntries(['/api', '/admin', '/stock', '/store', '/formations', '/management', '/articles', '/courses', '/media']
      .map(path => [path, 'http://127.0.0.1:8000'])),
  },

  build: {
    outDir: '../../stock/static/stock',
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
