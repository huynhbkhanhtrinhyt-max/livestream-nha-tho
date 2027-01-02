// Đọc thẳng file bài hát .show của FreeShow (Daniel chốt 29/12: chiếu được bài FreeShow mà không cần mở FreeShow). File là JSON [mã bài, nội dung]; thứ tự và
// chữ slide đọc bằng freeshowSlide.ts, giống hệt lúc hỏi FreeShow. Chỉ đọc, không bao giờ ghi vào file.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import type { ShowItem, VoteBoard } from '../../../../shared/protocol'
import type { FolderFile } from '../../lib/folderFiles'
import { log } from '../../lib/log'
import { layoutRefs, readCurrentSlide, showSchema, type FreeshowSlideInfo } from './freeshowSlide'
import { boxAlign, boxStyle, lineAlign, safeColor, textStyle } from './showStyle'

export const VIDEO_FILE = /\.(mp4|m4v|mov|webm|mkv|avi|wmv)$/i
const IMAGE_FILE = /\.(jpe?g|png|webp|gif|bmp)$/i

export interface ShowBackground {
  path: string
  kind: 'image' | 'video'
  loop: boolean
  /** Ảnh slide PowerPoint: hiện đủ, không cắt. */
  fit?: 'contain'
}
export interface OwnSlide {
  info: FreeshowSlideInfo
  items: ShowItem[]
  color: string | null
  /** Nền của slide này, hoặc của slide gần nhất phía trước (FreeShow giữ nền tới khi có nền khác). */
  background: ShowBackground | null
  /** Slide đang ẩn trong PowerPoint: qua slide thì bỏ qua, bấm thẳng vào ô thì vẫn chiếu. */
  hidden?: boolean
  /** Bảng bầu cử (voteService.ts). */
  vote?: VoteBoard
}
export interface OwnShow {
  id: string
  name: string
  slides: OwnSlide[]
  /** Bài PowerPoint chiếu bằng ảnh (lightDeck.ts); không có = bài hát FreeShow. */
  app?: 'powerpoint'
}

const css = z.string().nullish()
const rawItemSchema = z.looseObject({
  type: z.string().nullish(),
  style: css,
  align: css,
  auto: z.boolean().nullish(),
  lines: z.array(z.looseObject({ align: css, text: z.array(z.looseObject({ value: z.string().nullish(), style: css })).nullish() })).nullish(),
})
const extraSchema = z.looseObject({
  name: z.string().default(''),
  private: z.boolean().nullish(),
  settings: z.looseObject({ activeLayout: z.string().nullish() }).nullish(),
  timestamps: z.looseObject({ used: z.number().nullish(), modified: z.number().nullish() }).nullish(),
  media: z.record(z.string(), z.looseObject({ path: z.string().nullish(), id: z.string().nullish(), loop: z.boolean().nullish() })).nullish(),
})
const fileSchema = z.tuple([z.string(), showSchema.and(extraSchema)])
type RawShow = z.infer<typeof fileSchema>[1]
const slotSchema = z.looseObject({ background: z.string().nullish() }).catch({})

/** Khung chữ; loại khác (đồng hồ, hẹn giờ, trang web…) thì chỉ FreeShow vẽ được, bỏ qua. */
function readItems(raw: readonly unknown[] | undefined): ShowItem[] {
  return (raw ?? []).flatMap((entry) => {
    const item = rawItemSchema.safeParse(entry).data
    if (!item?.lines || (item.type ?? 'text') !== 'text') return []
    const lines = item.lines.map((line) => ({ align: lineAlign(line.align ?? ''), text: (line.text ?? []).map((part) => ({ value: part.value ?? '', style: textStyle(part.style ?? '') })) }))
    return [{ style: boxStyle(item.style ?? ''), align: boxAlign(item.align ?? ''), auto: item.auto === true, lines }]
  })
}

/** Nền gắn ở từng chỗ trong thứ tự chiếu (cha rồi các con, cùng cách đi với layoutRefs). */
function backgroundsOf(show: RawShow, layoutId: string): Array<string | null> {
  return (show.layouts?.[layoutId]?.slides ?? []).flatMap((entry) => {
    const parent = show.slides?.[entry.id]
    if (!parent) return []
    const ids = (parent.children ?? []).map((child) => (Array.isArray(child) ? child[0] : child)).filter((id) => id !== undefined)
    return [slotSchema.parse(entry).background ?? null, ...ids.map((id) => slotSchema.parse(entry.children?.[id]).background ?? null)]
  })
}

export function readShowFile(text: string, fallbackName: string): { show: OwnShow; hidden: boolean; used: number } {
  const [id, raw] = fileSchema.parse(JSON.parse(text))
  const layout = raw.settings?.activeLayout || Object.keys(raw.layouts ?? {})[0] || ''
  const backgrounds = backgroundsOf(raw, layout)
  const fileOf = (mediaId: string | null): ShowBackground | null => {
    const media = mediaId ? raw.media?.[mediaId] : undefined
    const file = media?.path || media?.id || ''
    if (!path.isAbsolute(file) || !(VIDEO_FILE.test(file) || IMAGE_FILE.test(file))) return null
    return { path: file, kind: VIDEO_FILE.test(file) ? 'video' : 'image', loop: media?.loop !== false }
  }
  let background: ShowBackground | null = null
  const name = raw.name || fallbackName
  const slides = layoutRefs(raw, layout).map((ref, index) => {
    background = fileOf(backgrounds[index] ?? null) ?? background
    const slide = raw.slides?.[ref.id]
    const settings = z.looseObject({ color: z.string().nullish() }).safeParse(slide?.settings).data
    return { info: { ...readCurrentSlide(raw, { id, layout, index }), showName: name }, items: readItems(slide?.items), color: safeColor(settings?.color), background }
  })
  return { show: { id, name, slides }, hidden: raw.private === true, used: raw.timestamps?.used ?? raw.timestamps?.modified ?? 0 }
}

export function createShowFiles(files: () => Promise<FolderFile[]>, read: (file: string) => Promise<string> = (file) => readFile(file, 'utf8')) {
  const cache = new Map<string, ReturnType<typeof readShowFile> | null>()
  let latest: Array<ReturnType<typeof readShowFile>> = []

  async function open(file: FolderFile): Promise<ReturnType<typeof readShowFile> | null> {
    const key = `${file.path}|${file.stamp}`
    const known = cache.get(key)
    if (known !== undefined) return known
    const parsed = await read(file.path)
      .then((text) => readShowFile(text, file.name))
      .catch(() => {
        log.warn(`Không đọc được bài hát "${file.name}"`)
        return null
      })
    cache.set(key, parsed)
    return parsed
  }

  /** Đọc lại thư mục; file không đổi thì lấy bản đã đọc. `onRead` chỉ gọi khi thật sự có file phải đọc, bài đã đọc tính là xong sẵn. */
  async function all(onRead: (done: number, total: number) => void = () => {}) {
    const list = await files()
    const keys = new Set(list.map((file) => `${file.path}|${file.stamp}`))
    let done = list.filter((file) => cache.has(`${file.path}|${file.stamp}`)).length
    const found = await Promise.all(
      list.map(async (file) => {
        const known = cache.has(`${file.path}|${file.stamp}`)
        const show = await open(file)
        if (!known) onRead(++done, list.length)
        return show
      }),
    )
    for (const key of cache.keys()) if (!keys.has(key)) cache.delete(key)
    latest = found.filter((entry) => entry !== null && !entry.hidden) as typeof latest
    return latest
  }

  return {
    all,
    count: (): number => latest.length,
    find: async (id: string): Promise<OwnShow | null> => (await all()).find(({ show }) => show.id === id)?.show ?? null,
    /** Bài FreeShow (đang mở) báo đang chiếu, tìm theo tên trong lần đọc gần nhất; số slide khác là file chưa lưu bản mới. */
    peek: (name: string, total: number): OwnShow | null => latest.find(({ show }) => show.name === name && show.slides.length === total)?.show ?? null,
  }
}

export type ShowFiles = ReturnType<typeof createShowFiles>
