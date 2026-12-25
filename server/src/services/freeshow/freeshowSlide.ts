// Đọc "slide đang chiếu" từ dữ liệu FreeShow (hàm thuần, dữ liệu lạ thì bỏ qua).
import { z } from 'zod'

export interface FreeshowSlideInfo {
  /** Các dòng chữ của slide nối bằng '\n'; '' khi không chiếu gì. */
  text: string
  /** Vị trí 1-based trong danh sách slide; null = output trống. */
  index: number | null
  total: number | null
  showName: string | null
  category: string | null
  /** globalGroup ?? group (vd 'verse', 'chorus'). */
  group: string | null
  isFirst: boolean
  hasBackground: boolean
  temp: boolean
  /** Dòng có cỡ chữ to hẳn so với phần còn lại của slide (thường là tên bài); null = chữ đều nhau. */
  mainLine: string | null
  /** Cửa sổ chiếu của FreeShow có gì để xem không: slide, hoặc chỉ hình / video nền, lớp phủ (25/12). */
  showing: boolean
}

const itemSchema = z
  .object({
    lines: z
      .array(z.object({ text: z.array(z.object({ value: z.string().optional(), style: z.string().optional() }).passthrough()).optional() }).passthrough())
      .optional(),
  })
  .passthrough()
type Item = z.infer<typeof itemSchema>

const childIdSchema = z.union([z.string(), z.array(z.string())])

export const showSchema = z
  .object({
    name: z.string().optional(),
    category: z.string().nullish(),
    slides: z
      .record(
        z.string(),
        z
          .object({
            group: z.string().nullish(),
            globalGroup: z.string().nullish(),
            children: z.array(childIdSchema).optional(),
            items: z.array(itemSchema).optional(),
          })
          .passthrough(),
      )
      .optional(),
    layouts: z
      .record(
        z.string(),
        z
          .object({
            slides: z
              .array(
                z
                  .object({ id: z.string(), children: z.record(z.string(), z.unknown()).optional() })
                  .passthrough(),
              )
              .optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough()
export type FreeshowShow = z.infer<typeof showSchema>

export const outSlideSchema = z
  .object({
    id: z.string(),
    layout: z.string().optional(),
    index: z.number().optional(),
    tempItems: z.array(z.unknown()).optional(),
  })
  .passthrough()
export type FreeshowOutSlide = z.infer<typeof outSlideSchema>

export interface SlideRef {
  id: string
  hasBackground: boolean
}

/** Danh sách slide theo đúng thứ tự FreeShow chiếu: cha rồi tới các con. */
export function layoutRefs(show: FreeshowShow, layoutId: string): SlideRef[] {
  const refs: SlideRef[] = []
  for (const entry of show.layouts?.[layoutId]?.slides ?? []) {
    const parent = show.slides?.[entry.id]
    if (!parent) continue
    refs.push({ id: entry.id, hasBackground: 'background' in entry })
    for (const child of parent.children ?? []) {
      const childId = Array.isArray(child) ? child[0] : child
      if (childId === undefined) continue
      const childEntry = entry.children?.[childId]
      const hasBackground = typeof childEntry === 'object' && childEntry !== null && 'background' in childEntry
      refs.push({ id: childId, hasBackground })
    }
  }
  return refs
}

/** To hơn mọi dòng khác từ 1,3 lần mới tính: lời bài hát luôn cùng 1 cỡ, tựa đề thật to gấp 1,8–3 lần dòng phụ. */
const MAIN_RATIO = 1.3

function biggestLine(lines: Array<{ text: string; size: number }>): string | null {
  const filled = lines.filter((line) => line.text.trim())
  const max = Math.max(0, ...filled.map((line) => line.size))
  const rest = filled.filter((line) => line.size < max)
  if (rest.length === 0 || rest.some((line) => line.size <= 0 || line.size * MAIN_RATIO > max)) return null
  return filled.filter((line) => line.size === max).map((line) => line.text.trim()).join('\n')
}

function readItems(items: readonly unknown[] | undefined): { text: string; mainLine: string | null } {
  const lines: Array<{ text: string; size: number }> = []
  for (const raw of items ?? []) {
    const parsed = itemSchema.safeParse(raw)
    if (!parsed.success) continue
    const item: Item = parsed.data
    for (const line of item.lines ?? []) {
      const parts = line.text ?? []
      const sizes = parts.map((t) => Number(/font-size:\s*([\d.]+)px/.exec(t.style ?? '')?.[1] ?? 0))
      lines.push({ text: parts.map((t) => t.value ?? '').join(''), size: Math.max(0, ...sizes) })
    }
  }
  return { text: lines.map((line) => line.text).join('\n'), mainLine: biggestLine(lines) }
}

export function emptySlideInfo(): FreeshowSlideInfo {
  return {
    text: '',
    index: null,
    total: null,
    showName: null,
    category: null,
    group: null,
    isFirst: false,
    hasBackground: false,
    temp: false,
    mainLine: null,
    showing: false,
  }
}

export function readCurrentSlide(show: FreeshowShow | null, outSlide: FreeshowOutSlide | null | undefined): FreeshowSlideInfo {
  if (!outSlide) return emptySlideInfo()
  const position = (outSlide.index ?? 0) + 1
  if (outSlide.id === 'temp') {
    return { ...emptySlideInfo(), ...readItems(outSlide.tempItems), index: position, isFirst: position === 1, temp: true, showing: true }
  }
  const base = { ...emptySlideInfo(), index: position, isFirst: position === 1, showing: true }
  if (!show) return base
  const info = { ...base, showName: show.name ?? null, category: show.category ?? null }
  const refs = layoutRefs(show, outSlide.layout ?? '')
  const ref = refs[position - 1]
  if (!ref) return { ...info, total: refs.length }
  const slide = show.slides?.[ref.id]
  return {
    ...info,
    ...readItems(slide?.items),
    total: refs.length,
    group: slide?.globalGroup ?? slide?.group ?? null,
    hasBackground: ref.hasBackground,
  }
}
