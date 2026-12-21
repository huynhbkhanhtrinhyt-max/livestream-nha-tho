// Xem trước OBS khi chưa phát (Daniel yêu cầu 22/12, trước đó nằm ở mục "Để sau"): khung Xem live / Đang lên sóng hiện
// ảnh của cảnh đang chọn trong OBS khoảng 1 hình/giây, để người vận hành thấy hình trước khi bấm BẮT ĐẦU PHÁT.
// Nhiều trang điều khiển cùng hỏi thì dùng chung 1 ảnh (bộ nhớ đệm), OBS chỉ chụp ~1 lần/giây.
import { z } from 'zod'
import type { ObsPreview } from '../../../shared/protocol'
import { ServiceError } from '../lib/serviceError'

export const PREVIEW_WIDTH = 960
export const PREVIEW_QUALITY = 70
export const PREVIEW_CACHE_MS = 800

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

  return {
    /** GET /api/obs/preview */
    async get(): Promise<ObsPreview> {
      const scene = currentScene()
      if (!scene) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng nên chưa xem trước được. Chờ vài giây.')
      if (cache && cache.scene === scene && now() - cache.at < PREVIEW_CACHE_MS) return { scene, image: cache.image }
      const { imageData } = screenshotSchema.parse(
        await request('GetSourceScreenshot', {
          sourceName: scene,
          imageFormat: 'jpg',
          imageWidth: PREVIEW_WIDTH,
          imageCompressionQuality: PREVIEW_QUALITY,
        }),
      )
      cache = { scene, image: imageData, at: now() }
      return { scene, image: imageData }
    },
  }
}

export type ObsPreviewService = ReturnType<typeof createObsPreview>
