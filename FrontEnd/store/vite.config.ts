import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const django = 'http://127.0.0.1:8000'

export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [react()],
  base: '/static/store/',
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    proxy: {
      '/store': django,
      '/stock': django,
      '/formations': django,
      '/courses': django,
      '/articles': django,
      '/management': django,
      '/admin': django,
      '/api': django,
      '/media': django,
    },
  },
  build: {
    outDir: '../../store/static/store',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
})
