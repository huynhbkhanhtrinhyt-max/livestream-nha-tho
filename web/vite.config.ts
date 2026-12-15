import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const webDir = path.dirname(fileURLToPath(import.meta.url))

// Vite chạy với root = web/. Khi dev, /api và /ws được chuyển sang server Node (cổng 80).
export default defineConfig({
  root: webDir,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(webDir, 'src'),
      '@shared': path.resolve(webDir, '../shared'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:80',
      '/ws': { target: 'ws://localhost:80', ws: true },
    },
  },
})
