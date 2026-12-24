// Giữ lớp phần mềm tự thêm ("Lời bài hát (tự động)", hình HDMI) phủ đúng khung hình OBS rồi khoá lại (Daniel yêu cầu 24/12: đêm
// lễ cửa sổ trình chiếu to quá khung, phải kéo tay). Lớp này phủ kín và nằm trên cùng nên bấm vào khung hình OBS là chọn trúng nó,
// lỡ tay là kéo lệch; khoá thì chuột không kéo được nữa. Đang lệch thì ghi nhật ký lệch bao nhiêu.
import { z } from 'zod'
import { log } from '../lib/log'
import { boxTransform } from './hdmiLayout'

type Request = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>

const itemSchema = z.object({ sceneItemId: z.number() })
const transformSchema = z.object({ sceneItemTransform: z.record(z.string(), z.unknown()) })

const same = (now: unknown, wanted: unknown) =>
  typeof now === 'number' && typeof wanted === 'number' ? Math.abs(now - wanted) < 0.5 : now === wanted

export interface PinTarget {
  sceneName: string
  sourceName: string
  canvas: { width: number; height: number }
}

/** Đặt lớp vừa khung + khoá. Lỗi thì chỉ ghi nhật ký: lớp vẫn đang có trong cảnh, không chặn việc khác. */
export async function pinToCanvas(request: Request, { sceneName, sourceName, canvas }: PinTarget): Promise<void> {
  try {
    const { sceneItemId } = itemSchema.parse(await request('GetSceneItemId', { sceneName, sourceName }))
    const { sceneItemTransform: now } = transformSchema.parse(await request('GetSceneItemTransform', { sceneName, sceneItemId }))
    const wanted = boxTransform({ x: 0, y: 0, ...canvas })
    if (!Object.entries(wanted).every(([key, value]) => same(now[key], value))) {
      await request('SetSceneItemTransform', { sceneName, sceneItemId, sceneItemTransform: wanted })
      log.info(`OBS: đặt "${sourceName}" vừa khung hình ở cảnh ${sceneName} (trước đó: vị trí ${now.positionX}, ${now.positionY}, cỡ ${now.width}×${now.height})`)
    }
    await request('SetSceneItemLocked', { sceneName, sceneItemId, sceneItemLocked: true })
  } catch (error) {
    log.warn(`Chưa đặt được "${sourceName}" vừa khung hình ở cảnh ${sceneName}: ${error instanceof Error ? error.message : String(error)}`)
  }
}
