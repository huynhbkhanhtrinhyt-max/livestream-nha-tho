// Thư mục của kiểu "Máy này" (Daniel chốt 29/12): PowerPoint lấy bài từ 1 thư mục thay vì mở hết file; FreeShow có bài hát, ảnh / video nền và âm thanh.
// Mặc định Documents\Powerpoint (chưa có thì tự tạo), đổi thì phần mềm nhớ. lyrics.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

export const folderKindSchema = z.enum(['powerpoint', 'shows', 'backgrounds', 'audio'])

/** `labels`: đường dẫn rút gọn để xem ("Documents\Powerpoint"); FreeShow có thể lấy từ nhiều thư mục. `chosen`: người dùng đã tự chọn. */
export const slideFolderSchema = z.object({
  kind: folderKindSchema,
  labels: z.array(z.string()),
  count: z.number().int().min(0),
  chosen: z.boolean(),
  /** Thư mục đã chọn không còn (rút USB, đổi tên). */
  missing: z.boolean(),
})
/** GET /api/lyrics/folders */
export const slideFoldersSchema = z.object({ folders: z.array(slideFolderSchema) })
/** POST /api/lyrics/folders/:kind/pick (chỉ máy chính): Windows hiện hộp chọn thư mục; `changed: false` = bấm Huỷ hoặc chọn lại thư mục cũ. */
export const folderPickResultSchema = slideFoldersSchema.extend({ changed: z.boolean() })
export const folderParamsSchema = z.object({ kind: folderKindSchema })

/** 1 file ảnh / video / âm thanh của FreeShow. `id`: mã ngắn, không đưa đường dẫn trên máy chính ra ngoài. */
export const freeshowFileSchema = z.object({ id: z.string(), name: z.string(), kind: z.enum(['image', 'video', 'audio']), seconds: z.number().nullable() })
/** GET /api/lyrics/freeshow-files: `playing` = file nền đang chiếu. */
export const freeshowFilesSchema = z.object({ media: z.array(freeshowFileSchema), audio: z.array(freeshowFileSchema), playing: z.string().nullable() })
export const freeshowFileParamsSchema = z.object({ id: z.string().regex(/^[a-f0-9]{16}$/) })
/** POST /api/lyrics/freeshow-audio: `stop` tắt hẳn. */
export const freeshowAudioBodySchema = z.object({ action: z.enum(['pause', 'resume', 'stop']) })
/** Nhạc đang phát qua FreeShow (thanh nhạc nhỏ dưới bảng slide). */
export const freeshowMusicSchema = z.object({ id: z.string(), name: z.string(), paused: z.boolean() })

export type FolderKind = z.infer<typeof folderKindSchema>
export type SlideFolder = z.infer<typeof slideFolderSchema>
export type SlideFolders = z.infer<typeof slideFoldersSchema>
export type FolderPickResult = z.infer<typeof folderPickResultSchema>
export type FreeshowFile = z.infer<typeof freeshowFileSchema>
export type FreeshowFiles = z.infer<typeof freeshowFilesSchema>
export type FreeshowMusic = z.infer<typeof freeshowMusicSchema>
export type FreeshowAudioAction = z.infer<typeof freeshowAudioBodySchema>['action']
