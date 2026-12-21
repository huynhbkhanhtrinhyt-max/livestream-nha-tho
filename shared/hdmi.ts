// Nhận slide qua dây HDMI (Daniel chốt 21/12): máy trình chiếu → bộ chia HDMI → card thu HDMI cắm máy live, OBS thấy
// như 1 nguồn (vd "Video Capture Device 2"). Cửa sổ nhỏ / Toàn màn hình / Xoá nền xanh làm thẳng trong OBS nên gần như
// không trễ. Lời tự động có 3 cách lấy chữ để người vận hành thử (Daniel chọn làm cả 3):
// qua mạng (chỉ lấy chữ từ FreeShow/PowerPoint) · lọc chữ trắng từ hình HDMI trong OBS · đọc chữ trong hình (OCR).
// lyrics.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'
import { projectionModeSchema, windowCornerSchema, windowSizeSchema } from './projectorModes'

/** Nhận slide qua: mạng nội bộ (như trước 21/12) hoặc dây HDMI vào OBS. */
export const slideSourceSchema = z.enum(['network', 'hdmi'])
/** Lời tự động khi dùng HDMI lấy chữ bằng: mạng (chỉ chữ) · lọc chữ trắng trong OBS · đọc chữ trong hình (OCR). */
export const hdmiLyricsMethodSchema = z.enum(['network', 'luma', 'ocr'])

export const hdmiSettingsSchema = z.object({
  /** Nguồn OBS là hình HDMI; null = chưa chọn. */
  inputName: z.string().min(1).max(200).nullable(),
  mode: projectionModeSchema,
  chroma: z.boolean(),
  corner: windowCornerSchema,
  size: windowSizeSchema,
  lyricsMethod: hdmiLyricsMethodSchema,
})
export const hdmiSettingsPatchSchema = hdmiSettingsSchema
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Không có gì để đổi' })

export const DEFAULT_HDMI_SETTINGS: HdmiSettings = {
  inputName: null,
  mode: 'off',
  chroma: false,
  corner: 'top-right',
  size: 'medium',
  lyricsMethod: 'network',
}

/** Nguồn OBS chọn được làm hình HDMI (nguồn có hình, đã bỏ lớp tự động của phần mềm). */
export const hdmiInputSchema = z.object({ name: z.string(), kind: z.string() })

export const hdmiStateSchema = z.object({
  settings: hdmiSettingsSchema,
  inputs: z.array(hdmiInputSchema),
  /** Câu cho người vận hành khi có trục trặc (không thấy nguồn đã chọn, OBS từ chối, chưa đọc được chữ…). */
  problem: z.string().nullable(),
  /** Đọc chữ (OCR): chữ đọc được lần gần nhất ('' = slide không có chữ); null = chưa đọc. */
  ocrText: z.string().nullable(),
})

export const DEFAULT_HDMI_STATE: HdmiState = { settings: DEFAULT_HDMI_SETTINGS, inputs: [], problem: null, ocrText: null }

/** PUT /api/lyrics/source: nhận slide qua mạng hay qua HDMI. */
export const slideSourceBodySchema = z.object({ source: slideSourceSchema })

export type SlideSource = z.infer<typeof slideSourceSchema>
export type HdmiLyricsMethod = z.infer<typeof hdmiLyricsMethodSchema>
export type HdmiSettings = z.infer<typeof hdmiSettingsSchema>
export type HdmiSettingsPatch = z.infer<typeof hdmiSettingsPatchSchema>
export type HdmiInput = z.infer<typeof hdmiInputSchema>
export type HdmiState = z.infer<typeof hdmiStateSchema>
