// Kiểu "Máy này" (Daniel chốt 25/12): máy chính vừa chiếu slide vừa phát live. Máy chiếu là màn hình thứ 2 (Windows + P → Extend),
// OBS lấy thẳng hình ở màn hình đó nên có đủ hiệu ứng, video trong slide; chỉ hiện khi đang trình chiếu. Máy chỉ có 1 màn hình (hoặc để
// Nhân bản) thì OBS quay thẳng cửa sổ đang chiếu, bị che vẫn có hình (Daniel chốt 26/12). Chữ cho Lời tự động đọc từ
// PowerPoint (scripts/doc-powerpoint.ps1) hoặc FreeShow đang mở trên chính máy đó. lyrics.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'
import { freeshowMusicSchema } from './slideFolders'
import { projectionModeSchema, projectorAppSchema, slideStyleSchema, windowCornerSchema, windowSizeSchema } from './projectorModes'

/** Không đặt `.default()` ở đây: `.partial()` của zod 4 vẫn điền giá trị mặc định, đổi 1 mục là các mục khác bị đưa về mặc định. */
export const localSettingsSchema = z.object({
  /** Màn hình người vận hành chọn là máy chiếu; null = tự lấy màn hình không phải màn hình chính. */
  screenId: z.string().min(1).max(400).nullable(),
  mode: projectionModeSchema,
  corner: windowCornerSchema,
  size: windowSizeSchema,
})
export const localSettingsPatchSchema = localSettingsSchema
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Không có gì để đổi' })

export const DEFAULT_LOCAL_SETTINGS: LocalSettings = {
  screenId: null,
  mode: 'off',
  corner: 'top-right',
  size: 'medium',
}

/** 1 màn hình của máy chính (OBS báo). `primary`: màn hình chính, nơi để cửa sổ Live Nhà Thờ. */
export const localScreenSchema = z.object({ id: z.string(), name: z.string(), primary: z.boolean() })

/** API của FreeShow trên máy chính (bảng slide, phím ← → cần nó): `starting` = đã bật, chờ FreeShow mở xong; `off` = chưa bật, cần [Chỉnh giúp FreeShow]. */
export const freeshowApiSchema = z.enum(['on', 'starting', 'off'])

/** Phần mềm đang mở sẵn các bài PowerPoint ở phía sau (Daniel yêu cầu 30/12: hiện vòng xoay + phần trăm). */
export const deckPrepSchema = z.object({
  percent: z.number().int().min(0).max(100),
  /** Mấy bài xong / tất cả. */
  done: z.number().int().min(0),
  total: z.number().int().min(0),
  /** `showId` các bài chưa xong: bấm chiếu thì phải chờ một chút. */
  pending: z.array(z.string()),
  /** Đang chờ slide trên máy chiếu đứng yên rồi mới làm tiếp. */
  paused: z.boolean(),
})

/** Tiến độ chuẩn bị 1 mục; null ở nơi dùng = xong hết. */
export const prepProgressSchema = z.object({ percent: z.number().int().min(0).max(100), done: z.number().int().min(0), total: z.number().int().min(0) })
/** 3 mục của FreeShow (Daniel yêu cầu 31/12). */
export const freeshowPrepSchema = z.object({ shows: prepProgressSchema.nullable(), media: prepProgressSchema.nullable(), audio: prepProgressSchema.nullable() })
export const FREESHOW_PREPARED: FreeshowPrepState = { shows: null, media: null, audio: null }

/** Đang chiếu PowerPoint kiểu nào (1/1/2027). `choice`: chọn trong Cài đặt · `now`: kiểu đang dùng · `today`: đã bấm [Chiếu nhẹ cho buổi này]. */
export const slideStyleStateSchema = z.object({ choice: slideStyleSchema, now: z.enum(['full', 'light']), today: z.boolean() })
export const DEFAULT_SLIDE_STYLE: SlideStyleState = { choice: 'auto', now: 'full', today: false }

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
  /** Hiện nút [Chỉnh giúp FreeShow] (26/12): máy 1 màn hình mà FreeShow không chịu mở cửa sổ chiếu, hoặc chưa bật API. */
  freeshowFix: z.boolean().default(false),
  freeshowApi: freeshowApiSchema.default('on'),
  /** FreeShow đang chiếu ở ngoài màn hình: slide chỉ có trên live, trên màn hình máy chính không thấy gì (26/12). */
  offScreen: z.boolean().default(false),
  /** Bài FreeShow do phần mềm tự chiếu, vì FreeShow đang tắt (Daniel chốt 29/12). false = FreeShow đang mở, chiếu qua nó. */
  ownShow: z.boolean().default(false),
  /** Bài PowerPoint đang nằm trên máy chiếu (`showId` của bảng slide); null = không có. */
  playing: z.string().nullable().default(null),
  /** Đổi khi thêm / bớt / sửa file trong thư mục PowerPoint, hoặc đổi thư mục: bảng slide tải lại (29/12). */
  folderStamp: z.string().default(''),
  /** Như trên, cho thư mục bài hát FreeShow. */
  showsStamp: z.string().default(''),
  music: freeshowMusicSchema.nullable().default(null),
  /** null = các bài đều sẵn sàng. */
  deckPrep: deckPrepSchema.nullable().default(null),
  freeshowPrep: freeshowPrepSchema.default({ shows: null, media: null, audio: null }),
  slideStyle: slideStyleStateSchema.default({ choice: 'auto', now: 'full', today: false }),
  /** Bài PowerPoint đang chiếu là ảnh do phần mềm tự chiếu, không phải PowerPoint thật. */
  asPicture: z.boolean().default(false),
})

export const DEFAULT_LOCAL_STATE: LocalState = { settings: DEFAULT_LOCAL_SETTINGS, screens: [], screenId: null, deviceId: null, openApps: [], front: null, problem: null, freeshowFix: false, freeshowApi: 'on', offScreen: false, ownShow: false, playing: null, folderStamp: '', showsStamp: '', music: null, deckPrep: null, freeshowPrep: FREESHOW_PREPARED, slideStyle: DEFAULT_SLIDE_STYLE, asPicture: false }

/** POST /api/lyrics/step: phím ← → chuyển slide của PowerPoint / FreeShow trên máy chính. */
export const slideStepBodySchema = z.object({ step: z.enum(['previous', 'next']) })

export type SlideStyleState = z.infer<typeof slideStyleStateSchema>
export type LocalSettings = z.infer<typeof localSettingsSchema>
export type LocalSettingsPatch = z.infer<typeof localSettingsPatchSchema>
export type LocalScreen = z.infer<typeof localScreenSchema>
export type FreeshowApi = z.infer<typeof freeshowApiSchema>
export type DeckPrepState = z.infer<typeof deckPrepSchema>
export type PrepProgress = z.infer<typeof prepProgressSchema>
export type FreeshowPrepState = z.infer<typeof freeshowPrepSchema>
export type LocalState = z.infer<typeof localStateSchema>
export type SlideStep = z.infer<typeof slideStepBodySchema>['step']
