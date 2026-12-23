// Xem trước OBS khi chưa phát (Daniel yêu cầu 22/12): khung Xem live hiện hình của cảnh đang chọn trong OBS để người vận
// hành thấy trước khi bấm BẮT ĐẦU PHÁT. Từ 24/12 (Daniel yêu cầu "luôn mượt như lúc đang phát"): 30 hình/giây.
// Chụp bám đúng nhịp vẽ của OBS (chờ khung kế tiếp bằng lô lệnh Sleep), không hẹn giờ trong Node: setTimeout của Windows
// lệch tới 50 ms làm hình trùng / hụt (đo 24/12: hẹn giờ trùng 23/210 hình, bám nhịp trùng 0, OBS không bỏ khung nào).
// Chỉ chạy khi có trang đang xem (ws/previewPush.ts); nhiều trang dùng chung 1 lần chụp. Máy chậm thì tự chụp thưa lại.
import { z } from 'zod'
import { packPreviewFrame } from '../../../shared/previewFrame'
import { ServiceError } from '../lib/serviceError'
import type { ObsBatchRequest } from './obsClient'

export const PREVIEW_WIDTH = 960
export const PREVIEW_QUALITY = 60
export const PREVIEW_FPS = 30
/** OBS tắt đúng lúc đang chụp thì lệnh đó không bao giờ có trả lời: quá chừng này coi như lỗi để lần sau chụp lại. */
export const REPLY_TIMEOUT_MS = 3000
/** OBS chưa sẵn sàng / vừa lỗi: chờ rồi thử lại. */
export const RETRY_MS = 1000
/** Việc chụp chiếm nhiều nhất chừng này thời gian của OBS, phần còn lại để OBS vẽ hình. */
const MAX_SHARE = 0.6
/** Số khung giữa 2 lần hỏi lại OBS đang vẽ bao nhiêu hình/giây (người dùng có thể đổi trong OBS). */
const RECHECK_FRAMES = 300

const screenshotSchema = z.object({ imageData: z.string() })
const videoSchema = z.object({ fpsNumerator: z.number().positive(), fpsDenominator: z.number().positive() })

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Chụp xong thì chờ mấy khung hình của OBS rồi chụp tiếp. `tookMs` = lần chụp mất bao lâu, `frameMs` = OBS vẽ 1 khung mất
 * bao lâu. Máy khoẻ: đủ 30 hình/giây (OBS đặt 60 thì lấy cách 1 khung). Máy chậm: thưa lại để OBS không bị nghẽn.
 */
export function framesToWait(tookMs: number, frameMs: number): number {
  const wanted = Math.round(1000 / PREVIEW_FPS / frameMs)
  const affordable = Math.ceil(tookMs / MAX_SHARE / frameMs)
  return Math.max(1, Math.max(wanted, affordable) - Math.floor(tookMs / frameMs))
}

/**
 * Giờ của hình, làm đều theo nhịp: OBS chạy ẩn thì Windows đánh thức nó trễ tới ~15 ms, nên giờ đo được lúc sớm lúc muộn.
 * Lấy bội số của 1 nhịp tính từ hình trước, nhích dần theo giờ đo để không trôi.
 */
export function steadyTime(previous: number | null, measured: number, stepMs: number): number {
  if (previous === null) return measured
  const ideal = previous + Math.max(1, Math.round((measured - previous) / stepMs)) * stepMs
  return ideal + (measured - ideal) * 0.05
}

export interface ObsPreviewDeps {
  /** obsService.request (OBS chưa nối thì ném lỗi). */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** obsService.batch: `Sleep` tính bằng khung hình của OBS. */
  batch: (requests: ObsBatchRequest[]) => Promise<unknown>
  /** Cảnh đang phát; OBS chưa sẵn sàng = null. */
  currentScene: () => string | null
}

/** `frame`: gói của shared/previewFrame.ts. `changed` = false khi hình y hệt lần trước (cảnh đứng yên): khỏi gửi lại. */
export type PreviewListener = (frame: Uint8Array, changed: boolean) => void

export function createObsPreview({ request, batch, currentScene }: ObsPreviewDeps) {
  let running = false

  async function answered<T>(reply: Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined
    const tooLong = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new ServiceError('not-ready', 'OBS chưa trả lời.')), REPLY_TIMEOUT_MS)
    })
    try {
      return await Promise.race([reply, tooLong])
    } finally {
      clearTimeout(timer)
    }
  }

  async function readFrameMs(): Promise<number> {
    const video = videoSchema.parse(await answered(request('GetVideoSettings')))
    return (1000 * video.fpsDenominator) / video.fpsNumerator
  }

  async function shoot(sceneName: string): Promise<string> {
    const shot = request('GetSourceScreenshot', {
      sourceName: sceneName,
      imageFormat: 'jpg',
      imageWidth: PREVIEW_WIDTH,
      imageCompressionQuality: PREVIEW_QUALITY,
    })
    return screenshotSchema.parse(await answered(shot)).imageData
  }

  return {
    /** Chụp liên tục khi `wanted()` còn đúng. Đang chạy rồi thì bỏ qua. OBS mất kết nối thì chờ, nối lại là chụp tiếp. */
    async run(wanted: () => boolean, onFrame: PreviewListener): Promise<void> {
      if (running) return
      running = true
      let last = ''
      let frameMs = 0
      let tookMs = 0
      let time: number | null = null
      try {
        for (let n = 0; wanted(); n++) {
          const scene = currentScene()
          if (!scene) {
            await sleep(RETRY_MS)
            continue
          }
          try {
            if (frameMs === 0 || n % RECHECK_FRAMES === 0) frameMs = await readFrameMs()
            const wait = framesToWait(tookMs, frameMs)
            await answered(batch([{ requestType: 'Sleep', requestData: { sleepFrames: wait } }]))
            const startedAt = performance.now()
            time = steadyTime(time, startedAt, (wait + Math.floor(tookMs / frameMs)) * frameMs)
            const image = await shoot(scene)
            const took = performance.now() - startedAt
            // Trung bình động: 1 lần chụp chậm lẻ loi không làm hụt nhịp.
            tookMs = tookMs === 0 ? took : tookMs * 0.8 + took * 0.2
            onFrame(packPreviewFrame(time, Buffer.from(image.slice(image.indexOf(',') + 1), 'base64')), image !== last)
            last = image
          } catch {
            frameMs = 0
            time = null
            await sleep(RETRY_MS)
          }
        }
      } finally {
        running = false
      }
    },
  }
}

export type ObsPreviewService = ReturnType<typeof createObsPreview>
