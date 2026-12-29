// Nguồn trong cảnh đang phát (Daniel chốt 21/12): thẻ Xem live liệt kê nguồn như bảng Sources của OBS, bấm 1 nguồn =
// chỉ chiếu nguồn đó (ẩn các nguồn khác trong cảnh). Lớp tự động của phần mềm (Lời bài hát, hình HDMI) và nguồn chỉ có
// tiếng không nằm trong danh sách.
import { z } from 'zod'
import { rotationSchema } from './rotation'
import { sourceZoomSchema } from './sourceZoom'
import { usbCameraSchema } from './usbCameras'

export * from './rotation'
export * from './sourceZoom'
export * from './usbCameras'

/** Loại nguồn để chọn biểu tượng: camera USB / card thu HDMI · cửa sổ · màn hình · trang web · ảnh · video · cảnh lồng. */
export const obsSourceKindSchema = z.enum(['camera', 'window', 'screen', 'browser', 'image', 'media', 'scene', 'other'])

export const obsSourceSchema = z.object({
  /** sceneItemId trong cảnh đang phát. */
  id: z.number().int(),
  name: z.string(),
  kind: obsSourceKindSchema,
  visible: z.boolean(),
  /** Góc xoay trong OBS (điện thoại làm camera thì xem `CameraView.rotation`). */
  rotation: rotationSchema,
  /** Đang phóng to bao nhiêu phần trăm (25/12). */
  zoom: sourceZoomSchema.default(100),
  /** Chỉ camera cắm vào máy (USB, card thu) mới có. */
  usb: usbCameraSchema.optional(),
})

export const obsSourcesSchema = z.object({
  /** Cảnh chứa các nguồn này (cảnh đang phát); null = OBS chưa nối. */
  scene: z.string().nullable(),
  /** Thứ tự trên → dưới như bảng Sources của OBS. */
  items: z.array(obsSourceSchema),
})

/** POST /api/obs/sources/:id/show */
export const showSourceParamsSchema = z.object({ id: z.coerce.number().int().min(0).max(1_000_000) })

export const EMPTY_OBS_SOURCES: ObsSources = { scene: null, items: [] }

/** Nguồn "Chụp cửa sổ" Chrome cho live mà nút "Mở Chrome cho live" tự thêm vào cảnh đang phát (Daniel chốt 22/12). */
export const LIVE_CHROME_SOURCE = 'Chrome cho live'

/**
 * POST /api/obs/youtube: `added` = vừa thêm nguồn (đang ẩn) vào cảnh `scene` · `existing` = cảnh đã có sẵn nguồn này ·
 * `no-obs` = OBS chưa sẵn sàng (hoặc từ chối) nên chỉ mở Chrome.
 */
export const liveChromeResultSchema = z.object({
  source: z.enum(['added', 'existing', 'no-obs']),
  scene: z.string().nullable(),
})

export type ObsSourceKind = z.infer<typeof obsSourceKindSchema>
export type ObsSource = z.infer<typeof obsSourceSchema>
export type ObsSources = z.infer<typeof obsSourcesSchema>
export type LiveChromeResult = z.infer<typeof liveChromeResultSchema>
