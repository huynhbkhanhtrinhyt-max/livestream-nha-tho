// Hình xem trước giả của cảnh đang chọn: tên cảnh + giờ + 1 vạch chạy ngang để thấy có mượt không.
import type { CameraWindow } from '@shared/protocol'
import type { PreviewFrame } from '@shared/previewFrame'

const WIDTH = 960
const HEIGHT = 540
/** Vạch chạy hết bề ngang trong 4 giây. */
const SWEEP_MS = 4000

export function drawMockPreview(canvas: HTMLCanvasElement, scene: string, small: CameraWindow, onFrame: (frame: PreviewFrame) => void): void {
  if (canvas.width !== WIDTH) {
    canvas.width = WIDTH
    canvas.height = HEIGHT
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const now = new Date()
  // Slide toàn màn hình phủ kín; bật cửa sổ nhỏ thì hình cảnh thu vào góc.
  ctx.resetTransform()
  if (small.available) {
    ctx.fillStyle = '#7c2d12'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.font = '64px sans-serif'
    ctx.fillText('Slide toàn màn hình', WIDTH / 2, 290)
    const scale = small.on ? { small: 0.24, medium: 0.34, large: 0.46 }[small.size] : 0
    const edge = WIDTH * 0.012
    ctx.translate(small.corner.endsWith('left') ? edge : WIDTH * (1 - scale) - edge, small.corner.startsWith('top') ? edge : HEIGHT * (1 - scale) - edge)
    ctx.scale(scale, scale)
  }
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
