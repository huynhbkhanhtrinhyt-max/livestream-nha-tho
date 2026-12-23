// Hình xem trước giả của cảnh đang chọn: tên cảnh + giờ + 1 vạch chạy ngang để thấy có mượt không.
import type { PreviewFrame } from '@shared/previewFrame'

const WIDTH = 960
const HEIGHT = 540
/** Vạch chạy hết bề ngang trong 4 giây. */
const SWEEP_MS = 4000

export function drawMockPreview(canvas: HTMLCanvasElement, scene: string, onFrame: (frame: PreviewFrame) => void): void {
  if (canvas.width !== WIDTH) {
    canvas.width = WIDTH
    canvas.height = HEIGHT
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const now = new Date()
  const sky = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT)
  sky.addColorStop(0, '#1e3a5f')
  sky.addColorStop(1, '#0b0f14')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fillRect(((now.getTime() % SWEEP_MS) / SWEEP_MS) * WIDTH, 0, 24, HEIGHT)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.font = '56px sans-serif'
  ctx.fillText(scene, WIDTH / 2, 250)
  ctx.fillStyle = '#cbd5e1'
  ctx.font = '36px sans-serif'
  ctx.fillText(now.toLocaleTimeString('vi-VN'), WIDTH / 2, 330)
  const time = performance.now()
  canvas.toBlob(
    async (blob) => {
      if (blob) onFrame({ time, jpeg: new Uint8Array(await blob.arrayBuffer()) })
    },
    'image/jpeg',
    0.7,
  )
}
