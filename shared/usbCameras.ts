// Camera cắm vào máy chính: USB hoặc card thu HDMI (Daniel chốt 29/12). Thêm ngay ở thẻ Xem live, không phải vào OBS; tắt thì camera ngừng chạy cho
// nhẹ máy mà hàng của nó vẫn còn để bật lại. obsSources.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

/** Nguồn trong cảnh là camera cắm vào máy. `added`: do phần mềm thêm, nên gỡ bằng nút ✕ được; camera thêm tay trong OBS thì không, khỏi xoá nhầm. */
export const usbCameraSchema = z.object({ off: z.boolean(), added: z.boolean() })

/** `id`: mã của OBS (video_device_id). `usedBy`: đã có trong cảnh đang phát với tên này; null = chưa. */
export const usbDeviceSchema = z.object({ id: z.string().min(1).max(1000), name: z.string(), usedBy: z.string().nullable() })
/** GET /api/obs/cameras */
export const usbDevicesSchema = z.object({ devices: z.array(usbDeviceSchema) })
/** POST /api/obs/cameras */
export const usbAddBodySchema = usbDeviceSchema.pick({ id: true })
/** `shown`: đã chiếu luôn; đang phát sóng thì để ẩn, không tự cắt hình. */
export const usbAddedSchema = z.object({ name: z.string(), scene: z.string(), shown: z.boolean() })
/** PUT /api/obs/cameras/:id/power (`id` = sceneItemId trong cảnh đang phát, như các nút khác của hàng nguồn) */
export const usbPowerBodySchema = z.object({ on: z.boolean() })

export type UsbCamera = z.infer<typeof usbCameraSchema>
export type UsbDevice = z.infer<typeof usbDeviceSchema>
export type UsbAdded = z.infer<typeof usbAddedSchema>
