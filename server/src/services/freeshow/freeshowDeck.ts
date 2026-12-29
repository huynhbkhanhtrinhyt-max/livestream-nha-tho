// Bảng slide FreeShow (Daniel chốt 26/12): danh sách bài, chữ từng slide, bấm slide nào chiếu slide đó, qua API của FreeShow trên máy chính.
import { z } from 'zod'
import type { SlideDeck } from '../../../../shared/protocol'
import { ServiceError } from '../../lib/serviceError'
import type { FreeshowCall } from './freeshowApi'
import { layoutRefs, readCurrentSlide, showSchema } from './freeshowSlide'

const showsSchema = z.record(z.string(), z.looseObject({ name: z.string(), private: z.boolean().nullish(), timestamps: z.looseObject({ used: z.number().nullish() }).nullish() }))
const outputSchema = z.looseObject({ slide: z.looseObject({ id: z.string() }).nullish() }).nullable()
const fullShowSchema = showSchema.and(z.looseObject({ settings: z.looseObject({ activeLayout: z.string().nullish() }).nullish() }))

export function createFreeshowDeck(call: FreeshowCall) {
  /** Bài + cách sắp slide đang dùng của bài đó (1 bài có thể có nhiều cách sắp). */
  async function readShow(id: string) {
    const parsed = fullShowSchema.safeParse(await call('get_show', { id }))
    if (!parsed.success) throw new ServiceError('bad-request', 'Không mở được bài này. Chọn bài khác hoặc mở trong FreeShow.')
    const show = parsed.data
    const layoutId = show.settings?.activeLayout || Object.keys(show.layouts ?? {})[0] || ''
    return { show, layoutId }
  }

  return {
    async load(wanted: string): Promise<SlideDeck> {
      const all = showsSchema.parse((await call('get_shows')) ?? {})
      const usable = Object.entries(all).filter(([, show]) => !show.private)
      const shows = usable.map(([id, { name }]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' }))
      const output = wanted ? null : outputSchema.safeParse(await call('get_output')).data
      const lastUsed = [...usable].sort(([, a], [, b]) => (b.timestamps?.used ?? 0) - (a.timestamps?.used ?? 0))[0]?.[0]
      // Bài người vận hành chọn → bài đang chiếu → bài dùng gần nhất. Bài vừa bị xoá trong FreeShow thì bỏ qua.
      const showId = [wanted, output?.slide?.id, lastUsed].find((id) => id && all[id]) ?? null
      if (!showId) return { app: 'freeshow', showId: null, title: '', shows, slides: [] }
      const { show, layoutId } = await readShow(showId)
      const slides = layoutRefs(show, layoutId).map((_, index) => {
        const { text, group } = readCurrentSlide(show, { id: showId, layout: layoutId, index })
        return { text, group }
      })
      return { app: 'freeshow', showId, title: show.name ?? all[showId].name, shows, slides }
    },
    /** `opened`: cửa sổ chiếu đang mở rồi thì đừng mở lại (FreeShow đặt lại vị trí cửa sổ, có thể chớp hình). */
    async show(showId: string, index: number, opened: boolean): Promise<void> {
      if (index === 0) await call('start_show', { id: showId })
      else await call('index_select_slide', { showId, layoutId: (await readShow(showId)).layoutId, index })
      if (!opened) await call('toggle_output_windows', { value: true })
    },
    /** Mở cửa sổ chiếu (chiếu ảnh / video nền mà chưa chiếu bài nào). */
    open: async (): Promise<void> => void (await call('toggle_output_windows', { value: true })),
    async stop(): Promise<void> {
      await call('toggle_output_windows', { value: false })
    },
  }
}

export type FreeshowDeck = ReturnType<typeof createFreeshowDeck>
