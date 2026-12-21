import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cascadeLayers from '@csstools/postcss-cascade-layers'
import legacy from '@vitejs/plugin-legacy'
import postcss from 'postcss'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const webDir = path.dirname(fileURLToPath(import.meta.url))

/**
 * TV đời cũ (Daniel thử 21/12: TV LG 65UP7550PTC đời 2021, webOS 6 ≈ Chrome 79, mở link xem live chỉ thấy màn hình
 * trắng vì không hiểu cú pháp `?.` `??`). Dựng cho trình duyệt từ Chrome 64 (TV LG/Samsung 2019–2020): hạ cú pháp JS,
 * thêm polyfill cho hàm còn thiếu, CSS có màu dự phòng cho màu oklch.
 */
const OLD_BROWSERS = ['chrome64', 'edge79', 'firefox67', 'safari12']

/**
 * Chrome < 99 bỏ qua cả khối `@layer` mà Tailwind v4 đặt mọi lớp CSS vào (trang mất hết màu, bố cục). Gỡ `@layer` bằng
 * polyfill của csstools: giữ đúng thứ tự ưu tiên giữa các lớp nên trình duyệt mới vẫn hiện y như cũ.
 */
function flattenCssLayers(): Plugin {
  return {
    name: 'livestream:flatten-css-layers',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== 'asset' || !file.fileName.endsWith('.css')) continue
        file.source = (await postcss([cascadeLayers()]).process(String(file.source), { from: undefined })).css
      }
    },
  }
}

// Vite chạy với root = web/. Khi dev, /api và /ws được chuyển sang server Node (cổng 80).
export default defineConfig({
  root: webDir,
  plugins: [
    react(),
    tailwindcss(),
    legacy({ modernTargets: 'chrome>=64, edge>=79, firefox>=67, safari>=12', modernPolyfills: true, renderLegacyChunks: false }),
    flattenCssLayers(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(webDir, 'src'),
      '@shared': path.resolve(webDir, '../shared'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: OLD_BROWSERS,
    cssTarget: OLD_BROWSERS,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:80',
      '/ws': { target: 'ws://localhost:80', ws: true },
    },
  },
})
