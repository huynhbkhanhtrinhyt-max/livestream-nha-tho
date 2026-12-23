// Xem trước OBS khi chưa phát (Daniel yêu cầu 22/12, trước đó nằm ở mục "Để sau"): khung Xem live / Đang lên sóng hiện
// ảnh của cảnh đang chọn trong OBS, để người vận hành thấy hình trước khi bấm BẮT ĐẦU PHÁT.
// Máy chính hỏi ~8 hình/giây cho đỡ giật (Daniel chốt 23/12), máy khác ~1 hình/giây cho nhẹ wifi. Nhiều trang cùng hỏi thì
// dùng chung 1 ảnh (bộ nhớ đệm + lần chụp đang chờ), OBS không bao giờ bị hỏi chồng.
import { z } from 'zod'
import type { ObsPreview } from '../../../shared/protocol'
import { ServiceError } from '../lib/serviceError'

export const PREVIEW_WIDTH = 960
export const PREVIEW_QUALITY = 70
export const PREVIEW_CACHE_MS = 100
/** OBS tắt đúng lúc đang chụp thì lệnh đó không bao giờ có trả lời: quá chừng này coi như lỗi để lần sau chụp lại. */
export const SHOT_TIMEOUT_MS = 3000

const screenshotSchema = z.object({ imageData: z.string() })

export interface ObsPreviewDeps {
  /** obsService.request (OBS chưa nối thì ném lỗi). */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** Cảnh đang phát; OBS chưa sẵn sàng = null. */
  currentScene: () => string | null
  now?: () => number
}

export function createObsPreview({ request, currentScene, now = Date.now }: ObsPreviewDeps) {
  let cache: (ObsPreview & { at: number }) | null = null
  let pending: { scene: string; shot: Promise<ObsPreview> } | null = null

  async function askObs(scene: string): Promise<unknown> {
    let timer: NodeJS.Timeout | undefined
    const tooLong = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new ServiceError('not-ready', 'OBS chưa trả lời. Chờ vài giây.')), SHOT_TIMEOUT_MS)
    })
    try {
      const shot = request('GetSourceScreenshot', {
        sourceName: scene,
        imageFormat: 'jpg',
        imageWidth: PREVIEW_WIDTH,
        imageCompressionQuality: PREVIEW_QUALITY,
      })
      return await Promise.race([shot, tooLong])
    } finally {
      clearTimeout(timer)
    }
  }

  async function shoot(scene: string): Promise<ObsPreview> {
    const { imageData } = screenshotSchema.parse(await askObs(scene))
    cache = { scene, image: imageData, at: now() }
    return { scene, image: imageData }
  }

  return {
    /** GET /api/obs/preview */
    async get(): Promise<ObsPreview> {
      const scene = currentScene()
      if (!scene) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng nên chưa xem trước được. Chờ vài giây.')
      if (cache && cache.scene === scene && now() - cache.at < PREVIEW_CACHE_MS) return { scene, image: cache.image }
      if (pending?.scene === scene) return pending.shot
      const mine = { scene, shot: shoot(scene) }
      pending = mine
      try {
        return await mine.shot
      } finally {
        if (pending === mine) pending = null
      }
    },
  }
}

export type ObsPreviewService = ReturnType<typeof createObsPreview>
