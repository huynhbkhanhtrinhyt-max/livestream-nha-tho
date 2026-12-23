// Camera USB trong OBS (dshow_input): tìm camera đặt nặng quá mức cần và đưa về tối đa 1080p, 30 hình/giây (Daniel chốt
// 23/12). TV chỉ nhận 1080p 30 hình/giây nên đặt cao hơn không đẹp hơn mà máy chính phải làm gấp đôi. Tên trường đã đọc từ
// OBS 33 thật: res_type 1 = tự chọn cỡ, frame_interval tính bằng 100 nano giây (-1 = theo OBS, 0 = cao nhất).
import { z } from 'zod'
import type { HeavyCamera } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'

const INTERVAL_30 = 333_333
const MAX_HEIGHT = 1080
const MAX_WIDTH = 1920
/** Camera mở lại mất 1–2 giây: thử lấy hình mỗi giây, quá chừng này lần không có hình thì trả lại như cũ. */
const CHECK_TIMES = 6

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string(), inputKind: z.string() })) })
const settingsSchema = z.object({
  inputSettings: z
    .object({ res_type: z.number().optional(), resolution: z.string().optional(), frame_interval: z.number().optional() })
    .passthrough(),
})
type CameraSettings = z.infer<typeof settingsSchema>['inputSettings']
const itemsSchema = z.object({ propertyItems: z.array(z.object({ itemEnabled: z.boolean(), itemValue: z.unknown() })) })

export interface ObsCamerasDeps {
  /** obsService.request (OBS chưa nối thì ném lỗi). */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  checkMs?: number
}

const size = (resolution: string | undefined) => {
  const [width, height] = (resolution ?? '').split('x').map(Number)
  return width > 0 && height > 0 ? { width, height } : null
}
const fits = (resolution: string | undefined) => {
  const box = size(resolution)
  return box !== null && box.width <= MAX_WIDTH && box.height <= MAX_HEIGHT
}

/** Mô tả chỗ nặng ("3840x2160, 60 hình/giây"); null = không nặng (kể cả để mặc định: camera chạy theo nhịp OBS). */
export function heavyDetail(settings: CameraSettings): string | null {
  if (settings.res_type !== 1) return null
  const interval = settings.frame_interval ?? -1
  const fast = interval === 0 || (interval > 0 && interval < INTERVAL_30 - 10)
  const large = size(settings.resolution) !== null && !fits(settings.resolution)
  if (!fast && !large) return null
  const speed = interval === 0 ? 'tốc độ cao nhất' : interval > 0 ? `${Math.round(10_000_000 / interval)} hình/giây` : ''
  return [settings.resolution ?? '', speed].filter(Boolean).join(', ')
}

export function createObsCameras({ request, checkMs = 1_000 }: ObsCamerasDeps) {
  async function read(): Promise<Array<{ name: string; settings: CameraSettings }>> {
    const { inputs } = inputListSchema.parse(await request('GetInputList'))
    const cameras = inputs.filter((input) => input.inputKind === 'dshow_input')
    return Promise.all(
      cameras.map(async ({ inputName }) => ({
        name: inputName,
        settings: settingsSchema.parse(await request('GetInputSettings', { inputName })).inputSettings,
      })),
    )
  }

  /** Cỡ hình sau khi giảm: đang vừa thì giữ, không thì cỡ lớn nhất camera có mà không quá 1080p. */
  async function lighterResolution(inputName: string, current: string | undefined): Promise<string | undefined> {
    if (fits(current)) return current
    const { propertyItems } = itemsSchema.parse(await request('GetInputPropertiesListPropertyItems', { inputName, propertyName: 'resolution' }))
    const area = (resolution: string) => (size(resolution)?.width ?? 0) * (size(resolution)?.height ?? 0)
    const usable = propertyItems.filter((item) => item.itemEnabled).map((item) => String(item.itemValue)).filter(fits)
    return usable.sort((a, b) => area(b) - area(a))[0]
  }

  /** Camera có hình không (nguồn chưa có hình thì OBS không chụp được). */
  async function hasPicture(sourceName: string): Promise<boolean> {
    for (let i = 0; i < CHECK_TIMES; i++) {
      await new Promise((resolve) => setTimeout(resolve, checkMs))
      try {
        await request('GetSourceScreenshot', { sourceName, imageFormat: 'jpg', imageWidth: 16 })
        return true
      } catch {
        // Camera đang mở lại
      }
    }
    return false
  }

  return {
    async heavy(): Promise<HeavyCamera[]> {
      return (await read()).flatMap(({ name, settings }) => {
        const detail = heavyDetail(settings)
        return detail === null ? [] : [{ name, detail }]
      })
    },

    /** Nút "Giảm camera xuống 30": mọi camera đang đặt nặng. Camera mất hình thì trả lại cài đặt cũ. */
    async lighten(): Promise<string[]> {
      const done: string[] = []
      for (const { name, settings } of (await read()).filter((camera) => heavyDetail(camera.settings) !== null)) {
        const resolution = await lighterResolution(name, settings.resolution)
        if (!resolution) throw new ServiceError('conflict', `Camera "${name}" không có cỡ hình nào nhẹ hơn. Chỉnh camera trong OBS.`)
        await request('SetInputSettings', { inputName: name, inputSettings: { res_type: 1, resolution, frame_interval: INTERVAL_30 }, overlay: true })
        if (!(await hasPicture(name))) {
          await request('SetInputSettings', { inputName: name, inputSettings: settings, overlay: false })
          log.warn(`Camera "${name}" mất hình khi giảm xuống ${resolution} 30 hình/giây: đã trả lại như cũ`)
          throw new ServiceError('conflict', `Camera "${name}" không chạy được ở mức nhẹ hơn, đã trả lại như cũ. Nhờ người kỹ thuật chỉnh trong OBS.`)
        }
        log.info(`Đã giảm camera "${name}" xuống ${resolution}, 30 hình/giây (trước: ${heavyDetail(settings)})`)
        done.push(name)
      }
      if (done.length === 0) throw new ServiceError('conflict', 'Camera đã ở mức nhẹ rồi.')
      return done
    },
  }
}

export type ObsCameras = ReturnType<typeof createObsCameras>
