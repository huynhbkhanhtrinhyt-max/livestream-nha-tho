// Kiểu "Máy này" (Daniel chốt 25/12): máy chính vừa chiếu slide vừa phát live. Máy chiếu là màn hình thứ 2 (Windows + P → Extend),
// OBS lấy thẳng hình ở màn hình đó nên có đủ hiệu ứng, video trong slide; chỉ hiện khi đang trình chiếu. Máy chỉ có 1 màn hình (hoặc để
// Nhân bản) thì OBS quay thẳng cửa sổ đang chiếu, bị che vẫn có hình (Daniel chốt 26/12). Chữ cho Lời tự động đọc từ
// PowerPoint (scripts/doc-powerpoint.ps1) hoặc FreeShow đang mở trên chính máy đó. lyrics.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'
import { projectionModeSchema, projectorAppSchema, windowCornerSchema, windowSizeSchema } from './projectorModes'

export const localSettingsSchema = z.object({
  /** Màn hình người vận hành chọn là máy chiếu; null = tự lấy màn hình không phải màn hình chính. */
  screenId: z.string().min(1).max(400).nullable(),
  mode: projectionModeSchema,
  chroma: z.boolean(),
  corner: windowCornerSchema,
  size: windowSizeSchema,
})
export const localSettingsPatchSchema = localSettingsSchema
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Không có gì để đổi' })

export const DEFAULT_LOCAL_SETTINGS: LocalSettings = {
  screenId: null,
  mode: 'off',
  chroma: false,
  corner: 'top-right',
  size: 'medium',
}

/** 1 màn hình của máy chính (OBS báo). `primary`: màn hình chính, nơi để cửa sổ Live Nhà Thờ. */
export const localScreenSchema = z.object({ id: z.string(), name: z.string(), primary: z.boolean() })

export const localStateSchema = z.object({
  settings: localSettingsSchema,
  screens: z.array(localScreenSchema),
  /** Màn hình đang dùng làm máy chiếu; null = máy có 1 màn hình (quay cửa sổ đang chiếu), hoặc chưa hỏi được OBS. */
  screenId: z.string().nullable(),
  /** Máy trong `projectors` đang chiếu trên máy chính (PowerPoint hoặc FreeShow); null = chưa mở phần mềm nào. */
  deviceId: z.string().nullable(),
  /** Phần mềm đang mở trên máy chính (bảng slide có nút chuyển khi mở cả hai). */
  openApps: z.array(projectorAppSchema).default([]),
  /** Phần mềm đang có cửa sổ chiếu nằm trên cùng; null = chưa chiếu. */
  front: projectorAppSchema.nullable().default(null),
  /** Câu cho người vận hành khi có trục trặc. */
  problem: z.string().nullable(),
  /** Máy 1 màn hình, FreeShow không chịu mở cửa sổ chiếu: hiện nút [Chỉnh giúp FreeShow] (26/12). */
  freeshowFix: z.boolean().default(false),
  /** FreeShow đang chiếu ở ngoài màn hình: slide chỉ có trên live, trên màn hình máy chính không thấy gì (26/12). */
  offScreen: z.boolean().default(false),
})

export const DEFAULT_LOCAL_STATE: LocalState = { settings: DEFAULT_LOCAL_SETTINGS, screens: [], screenId: null, deviceId: null, openApps: [], front: null, problem: null, freeshowFix: false, offScreen: false }

/** POST /api/lyrics/step: nút ◀ ▶ chuyển slide của PowerPoint / FreeShow trên máy chính. */
export const slideStepBodySchema = z.object({ step: z.enum(['previous', 'next']) })

export type LocalSettings = z.infer<typeof localSettingsSchema>
export type LocalSettingsPatch = z.infer<typeof localSettingsPatchSchema>
export type LocalScreen = z.infer<typeof localScreenSchema>
export type LocalState = z.infer<typeof localStateSchema>
export type SlideStep = z.infer<typeof slideStepBodySchema>['step']
