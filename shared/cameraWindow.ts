// Cửa sổ nhỏ của camera / video đè lên slide Toàn màn hình (Daniel chốt 30/12): slide phủ kín thì nguồn đang chiếu ở thẻ Xem live hiện thành ô nhỏ ở
// góc. Slide thôi toàn màn hình là ô nhỏ mất, hình to lại; lần toàn màn hình sau lại bắt đầu ở Tắt. Vị trí, cỡ thì nhớ.
import { z } from 'zod'
import { windowCornerSchema, windowSizeSchema } from './projectorModes'

export const cameraWindowPlaceSchema = z.object({ corner: windowCornerSchema, size: windowSizeSchema })

export const cameraWindowSchema = cameraWindowPlaceSchema.extend({
  /** Slide đang chiếu Toàn màn hình và OBS sẵn sàng: hiện hàng nút. */
  available: z.boolean(),
  on: z.boolean(),
})

/** PUT /api/obs/camera-window */
export const cameraWindowPatchSchema = cameraWindowPlaceSchema
  .extend({ on: z.boolean() })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Không có gì để đổi' })

/** Dưới phải: chữ chạy trên TV đi ngang phía trên. */
export const DEFAULT_CAMERA_WINDOW_PLACE: CameraWindowPlace = { corner: 'bottom-right', size: 'medium' }
export const CAMERA_WINDOW_OFF: CameraWindow = { ...DEFAULT_CAMERA_WINDOW_PLACE, available: false, on: false }

export type CameraWindowPlace = z.infer<typeof cameraWindowPlaceSchema>
export type CameraWindow = z.infer<typeof cameraWindowSchema>
export type CameraWindowPatch = z.infer<typeof cameraWindowPatchSchema>
