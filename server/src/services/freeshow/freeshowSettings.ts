// Đọc / sửa cài đặt của FreeShow (settings.json, bản 1.6.8) cho nút [Chỉnh giúp FreeShow] (Daniel chốt 26/12). Hàm thuần, freeshowSetup.ts
// lo phần đóng / mở FreeShow và ghi file.
// - Chỗ đặt cửa sổ chiếu, máy 1 màn hình: đặt ở màn hình chính mà FreeShow đang mở to thì nó không chịu chiếu, báo "Could not show output
//   window on current display". Đặt hẳn ra NGOÀI màn hình thì bấm nút chiếu là chiếu luôn, không che gì, OBS vẫn quay được cửa sổ đó (đã đo:
//   chạy đều, không đen). Cắm máy chiếu vào thì FreeShow thấy chỗ đó không thuộc màn hình nào nên tự đưa sang màn hình thứ 2 (chỉ khi có đúng
//   1 cửa sổ chiếu).
// - API (bảng slide, Trước / Sau): FreeShow tự mở cổng 5505 / 5506 khoảng 3 giây sau khi nạp cài đặt có `serverData.companion.enabled`.
import { z } from 'zod'
import { ServiceError } from '../../lib/serviceError'

/** Xa mọi màn hình thật, vẫn dưới giới hạn toạ độ 32767 của Windows khi màn hình phóng 200–300%. */
export const OFF_SCREEN_X = 10_000

const boundsSchema = z.looseObject({ x: z.number(), y: z.number(), width: z.number(), height: z.number() })
const outputSchema = z.looseObject({
  enabled: z.boolean().optional(),
  invisible: z.boolean().optional(),
  stageOutput: z.string().optional(),
  boundsLocked: z.boolean().optional(),
  forcedResolution: z.unknown().optional(),
  bounds: boundsSchema,
})
export const freeshowSettingsSchema = z.looseObject({
  outputs: z.record(z.string(), outputSchema),
  serverData: z.looseObject({ companion: z.looseObject({ enabled: z.boolean().optional() }).optional() }).optional(),
})
export type FreeshowSettings = z.infer<typeof freeshowSettingsSchema>

const NOT_SIMPLE = 'FreeShow trên máy này đặt cửa sổ chiếu theo kiểu riêng nên không tự chỉnh được. Thu cửa sổ FreeShow nhỏ lại (chưa tới nửa màn hình) rồi bấm Ctrl + O.'

/** Các cửa sổ chiếu thật (không tính loại chỉ gửi qua mạng, FreeShow không mở cửa sổ cho nó). */
const windows = (settings: FreeshowSettings) => Object.entries(settings.outputs).filter(([, output]) => output.enabled !== false && !output.invisible)

/** Màn hình chính luôn bắt đầu ở 0,0: cửa sổ chiếu chồng quá nửa lên đó là FreeShow không chịu chiếu. */
export function isOnMainScreen(settings: FreeshowSettings): boolean {
  return windows(settings).some(([, { bounds, boundsLocked }]) => !boundsLocked && Math.abs(bounds.x) < bounds.width / 2 && Math.abs(bounds.y) < bounds.height / 2)
}

/** Nhiều cửa sổ chiếu, hoặc ép cỡ hình riêng: đừng tự dời. */
const canMove = (settings: FreeshowSettings): boolean => windows(settings).length === 1 && !windows(settings)[0][1].forcedResolution

/** Đặt cửa sổ chiếu ra ngoài màn hình; mọi cài đặt khác giữ nguyên. */
function moveOffScreen(settings: FreeshowSettings): FreeshowSettings {
  const [id, output] = windows(settings)[0]
  const bounds = { ...output.bounds, x: OFF_SCREEN_X, y: 0, width: output.bounds.width || 1920, height: output.bounds.height || 1080 }
  // `screen` trống: giống hệt lúc tự gõ X trong FreeShow (Choose screen → Change output values).
  return { ...settings, outputs: { ...settings.outputs, [id]: { ...output, bounds, screen: null, boundsLocked: false } } }
}

export const isApiOn = (settings: FreeshowSettings): boolean => settings.serverData?.companion?.enabled === true

/** Giống hệt lúc bật API trong FreeShow (Settings → Connection). Mật khẩu người dùng đã đặt thì giữ. */
const turnOnApi = (settings: FreeshowSettings): FreeshowSettings => ({
  ...settings,
  serverData: { ...settings.serverData, companion: { ...settings.serverData?.companion, enabled: true } },
})

/** Mọi thứ nút [Chỉnh giúp FreeShow] đổi. `move`: máy 1 màn hình nên cần dời cửa sổ chiếu. Dời không được thì vẫn bật API; không còn gì để chỉnh thì báo. */
export function improve(settings: FreeshowSettings, move: boolean): FreeshowSettings {
  if (!move) return turnOnApi(settings)
  if (canMove(settings)) return moveOffScreen(turnOnApi(settings))
  if (isApiOn(settings)) throw new ServiceError('conflict', NOT_SIMPLE)
  return turnOnApi(settings)
}
