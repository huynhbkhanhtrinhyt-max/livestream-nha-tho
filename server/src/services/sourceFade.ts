// Đổi nguồn trong cảnh kiểu mờ dần (Daniel chốt 22/12): chuyển cảnh Fade của OBS chỉ chạy khi đổi CẢNH, còn bật/tắt nguồn
// thì cắt ngay. Ở đây gắn tạm bộ lọc màu (độ mờ) vào nguồn rồi đổi độ mờ mỗi khung hình bằng 1 lô lệnh chạy ngay trong OBS
// (đã thử OBS 33: ~0,33 giây, đều). Xong hoặc lỗi giữa chừng đều gỡ bộ lọc, nguồn không bao giờ bị kẹt ở trạng thái mờ.
import { z } from 'zod'
import { log } from '../lib/log'
import { obsErrorCode, type ObsBatchRequest } from './obsClient'

/** Thời gian mờ dần, dùng chung cho đổi cảnh và đổi nguồn. */
export const FADE_MS = 300
export const FADE_FILTER = 'Mờ dần (tự động)'
const RESOURCE_NOT_FOUND = 600
const RESOURCE_ALREADY_EXISTS = 601

const videoSchema = z.object({ fpsNumerator: z.number().positive(), fpsDenominator: z.number().positive() })

export interface FadeItem {
  sourceName: string
  sceneItemIndex: number
  sceneItemEnabled: boolean
}

interface Fade {
  sourceName: string
  from: 0 | 1
}

/**
 * Nguồn nào cần mờ: nguồn đang hiện nằm TRÊN nguồn mới thì mờ đi (lộ nguồn mới bên dưới); không có nguồn nào che ở trên thì
 * nguồn mới hiện dần đè lên nguồn cũ bên dưới.
 */
export function planFade(target: FadeItem, others: FadeItem[]): Fade[] {
  const above = others.filter(
    (item) => item.sceneItemEnabled && item.sceneItemIndex > target.sceneItemIndex && item.sourceName !== target.sourceName,
  )
  if (above.length > 0) return [...new Set(above.map((item) => item.sourceName))].map((sourceName) => ({ sourceName, from: 1 }))
  return target.sceneItemEnabled ? [] : [{ sourceName: target.sourceName, from: 0 }]
}

export function fadeRequests(fades: Fade[], steps: number): ObsBatchRequest[] {
  return Array.from({ length: steps }, (_, i) => (i + 1) / steps).flatMap((progress) => [
    ...fades.map(({ sourceName, from }) => ({
      requestType: 'SetSourceFilterSettings',
      requestData: { sourceName, filterName: FADE_FILTER, filterSettings: { opacity: from === 1 ? 1 - progress : progress } },
    })),
    { requestType: 'Sleep', requestData: { sleepFrames: 1 } },
  ])
}

export interface SourceFadeDeps {
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** Chạy cả lô lệnh trong OBS, `Sleep` tính bằng khung hình. */
  batch: (requests: ObsBatchRequest[]) => Promise<unknown>
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createSourceFade({ request, batch }: SourceFadeDeps) {
  async function removeFilter(sourceName: string): Promise<void> {
    try {
      await request('RemoveSourceFilter', { sourceName, filterName: FADE_FILTER })
    } catch (error) {
      if (obsErrorCode(error) !== RESOURCE_NOT_FOUND) log.warn(`Không gỡ được bộ lọc mờ dần của ${sourceName}: ${message(error)}`)
    }
  }

  async function addFilter({ sourceName, from }: Fade): Promise<void> {
    const filterSettings = { opacity: from }
    try {
      await request('CreateSourceFilter', { sourceName, filterName: FADE_FILTER, filterKind: 'color_filter_v2', filterSettings })
    } catch (error) {
      if (obsErrorCode(error) !== RESOURCE_ALREADY_EXISTS) throw error
      await request('SetSourceFilterSettings', { sourceName, filterName: FADE_FILTER, filterSettings })
    }
  }

  return {
    /** Mờ dần từ `others` sang `target`. `enable` hiện nguồn mới, `hideOthers` ẩn nguồn cũ. Không mờ được thì cắt ngay. */
    async run(target: FadeItem, others: FadeItem[], enable: () => Promise<void>, hideOthers: () => Promise<void>): Promise<void> {
      const fades = planFade(target, others)
      // Máy tắt ngang giữa lúc mờ thì bộ lọc có thể còn sót làm nguồn trong suốt: gỡ trước khi chiếu.
      await removeFilter(target.sourceName)
      try {
        let ready = false
        let steps = 0
        try {
          const video = videoSchema.parse(await request('GetVideoSettings'))
          steps = Math.max(2, Math.round((video.fpsNumerator / video.fpsDenominator) * (FADE_MS / 1000)))
          for (const fade of fades) await addFilter(fade)
          ready = fades.length > 0
        } catch (error) {
          log.warn(`Không mờ dần được, đổi nguồn ngay: ${message(error)}`)
          for (const fade of fades) await removeFilter(fade.sourceName)
        }
        await enable()
        if (ready) {
          try {
            await batch(fadeRequests(fades, steps))
          } catch (error) {
            log.warn(`Mờ dần bị ngắt giữa chừng: ${message(error)}`)
          }
        }
        await hideOthers()
      } finally {
        for (const fade of fades) await removeFilter(fade.sourceName)
      }
    },
  }
}

export type SourceFade = ReturnType<typeof createSourceFade>
