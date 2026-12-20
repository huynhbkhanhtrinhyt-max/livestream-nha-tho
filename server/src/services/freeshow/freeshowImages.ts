// Ảnh màn hình trình chiếu của 1 máy FreeShow: chỉ lấy khi máy đó lên hình dạng Cửa sổ nhỏ / Toàn màn hình.
// Cách chính: chụp từng tấm (freeshowSnapshot, lệnh OUTPUT_FRAME), FreeShow không hiện thông báo "Output screen capture".
// FreeShow không trả lời (bản cũ, đang bật NDI…) thì quay về cách cũ: đăng ký nhận ảnh theo đợt (freeshowBurst).
import { log } from '../../lib/log'
import { createFrameBurst } from './freeshowBurst'
import { createFrameGate } from './freeshowFrames'
import { decodeImage, decodeJpeg } from './freeshowJpeg'
import { frameSchema, snapshotSchema } from './freeshowMessages'
import { createSnapshots } from './freeshowSnapshot'

export type FreeshowImageMode = 'snapshot' | 'stream'

export interface FreeshowImagesDeps {
  host: string
  send: (channel: string, data: unknown) => void
  onFrame: (image: Buffer) => void
  now: () => number
}

export function createFreeshowImages({ host, send, onFrame, now }: FreeshowImagesDeps) {
  let on = false
  let outputId: string | null = null
  let mode: FreeshowImageMode = 'snapshot'
  let lastShot: Buffer | null = null // ảnh OUTPUT_FRAME nhận lần trước
  const frames = createFrameGate({ onFrame, enabled: () => on, now })

  const burst = createFrameBurst({
    subscribe: () => outputId !== null && send('STREAM_SUBSCRIBE', { outputId }),
    unsubscribe: () => outputId !== null && send('STREAM_UNSUBSCRIBE', { outputId }),
    flush: () => frames.flush(),
  })
  const snapshots = createSnapshots({
    request: () => send('OUTPUT_FRAME', { outputId }),
    onUnsupported: () => {
      log.warn(`FreeShow ${host} không trả lời lệnh chụp ảnh, chuyển sang nhận ảnh liên tục`)
      mode = 'stream'
      sync()
    },
  })

  /** Bật/tắt cách lấy ảnh đang dùng cho khớp: cần ảnh và đã biết cửa sổ trình chiếu nào. */
  function sync(): void {
    const active = on && outputId !== null
    const engine = mode === 'snapshot' ? snapshots : burst
    const other = mode === 'snapshot' ? burst : snapshots
    other.stop()
    if (active) engine.start()
    else engine.stop()
  }

  return {
    getMode: (): FreeshowImageMode => mode,
    setOn(next: boolean): void {
      if (next === on) return
      on = next
      sync()
    },
    /** Tin OUT: biết cửa sổ trình chiếu (lần đầu thì bắt đầu lấy ảnh) và slide vừa đổi. */
    slideChanged(id: string): void {
      frames.newSlide()
      const first = outputId === null
      outputId = id
      if (first) {
        sync() // vừa nối: bắt đầu lấy ảnh (chụp ngay 1 tấm), chưa phải đổi slide
        return
      }
      if (!on) return
      if (mode === 'snapshot') snapshots.slideChanged()
      else burst.slideChanged()
    },
    /** Tin ảnh từ FreeShow; trả true nếu là tin ảnh. */
    handle(channel: string, data: unknown): boolean {
      if (channel === 'STREAM_FRAME') {
        const parsed = frameSchema.safeParse(data)
        const jpeg = on && parsed.success ? decodeJpeg(parsed.data.jpeg) : null
        if (jpeg) frames.push(jpeg)
        return true
      }
      if (channel === 'OUTPUT_FRAME') {
        const parsed = snapshotSchema.safeParse(data)
        const image = on && parsed.success ? decodeImage(parsed.data.frame) : null
        // Khác tấm trước = slide còn đang chuyển, chụp thêm (freeshowSnapshot). PNG cùng hình thì trùng từng byte.
        snapshots.received(image === null || lastShot === null || !lastShot.equals(image))
        if (image) lastShot = image
        if (image) {
          frames.push(image)
          frames.flush()
        }
        return true
      }
      return false
    },
    /** Đang chờ ảnh chụp (ảnh lớn đang tải qua wifi). */
    busy: (): boolean => mode === 'snapshot' && snapshots.busy(),
    /** Nối lại (có thể FreeShow vừa mở lại): quên cửa sổ trình chiếu, thử lại cách chụp từng tấm. */
    reset(): void {
      outputId = null
      lastShot = null
      mode = 'snapshot'
      sync()
    },
    close(): void {
      on = false
      sync()
    },
  }
}

export type FreeshowImages = ReturnType<typeof createFreeshowImages>
