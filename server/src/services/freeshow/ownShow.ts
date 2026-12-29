// Tự chiếu bài hát + ảnh / video nền của FreeShow khi FreeShow đang tắt (Daniel chốt 29/12). Ở đây chỉ nhớ đang ở bài nào, slide nào; hình do trang vẽ
// (ShowSlideView): lớp trong OBS, khung Xem live và cửa sổ máy chiếu. FreeShow đang mở thì không dùng tới (slideDeck.ts chọn).
import type { SlideDeck, SlideStep } from '../../../../shared/protocol'
import { ServiceError } from '../../lib/serviceError'
import { emptySlideInfo, type FreeshowSlideInfo } from './freeshowSlide'
import type { OwnShow, OwnSlide, ShowBackground, ShowFiles } from './showFiles'

const GONE = 'Không mở được bài này nữa. Chọn bài khác.'

export interface OwnShowDeps {
  shows: ShowFiles
  /** Slide đang chiếu; null = không chiếu gì (lyricsService.pushOwnShow). */
  onSlide: (info: FreeshowSlideInfo | null) => void
}

export function createOwnShow({ shows, onSlide }: OwnShowDeps) {
  let now: { show: OwnShow; index: number } | null = null
  /** Ảnh / video bấm ở tab Media: nằm dưới chữ, slide nào có nền riêng thì nền đó thắng. */
  let media: ShowBackground | null = null
  let last: string | null = null

  const report = () => onSlide(now ? now.show.slides[now.index].info : media ? { ...emptySlideInfo(), hasBackground: true, showing: true } : null)

  async function open(id: string): Promise<OwnShow> {
    const show = await shows.find(id)
    if (!show) throw new ServiceError('bad-request', GONE)
    if (show.slides.length === 0) throw new ServiceError('conflict', 'Bài này chưa có slide nào.')
    return show
  }

  return {
    active: (): boolean => now !== null || media !== null,
    media: (): string | null => media?.path ?? null,
    /** Slide để vẽ. */
    current(): OwnSlide | null {
      const slide = now?.show.slides[now.index]
      if (slide) return { ...slide, background: slide.background ?? media }
      return media ? { info: emptySlideInfo(), items: [], color: null, background: media } : null
    },
    /** Đổi khi đổi slide (trang mờ dần giữa 2 slide). */
    key: (): string => (now ? `${now.show.id}|${now.index}` : (media?.path ?? '')),

    async load(wanted: string): Promise<SlideDeck> {
      const all = await shows.all()
      const list = all.map(({ show }) => ({ id: show.id, name: show.name }))
      const newest = [...all].sort((a, b) => b.used - a.used)[0]?.show.id
      const id = [wanted, now?.show.id, last, newest].find((entry) => entry && all.some(({ show }) => show.id === entry))
      const show = all.find((entry) => entry.show.id === id)?.show
      if (!show) return { app: 'freeshow', showId: null, title: '', shows: list, slides: [] }
      return { app: 'freeshow', showId: show.id, title: show.name, shows: list, slides: show.slides.map(({ info }) => ({ text: info.text, group: info.group })) }
    },
    /** `index` đếm từ 1; 0 = từ đầu. */
    async show(id: string, index: number): Promise<void> {
      const show = await open(id)
      now = { show, index: Math.min(Math.max(index, 1), show.slides.length) - 1 }
      last = id
      report()
    },
    step(step: SlideStep): void {
      if (!now) return
      const index = now.index + (step === 'next' ? 1 : -1)
      if (index < 0 || index >= now.show.slides.length) return // hết bài thì đứng yên, không tắt
      now = { ...now, index }
      report()
    },
    playMedia(file: ShowBackground): void {
      media = file
      report()
    },
    clearMedia(): void {
      if (!media) return
      media = null
      report()
    },
    /** Thôi chiếu: bấm Dừng chiếu, hoặc PowerPoint / FreeShow vừa chiếu thay. */
    stop(): void {
      if (!now && !media) return
      now = null
      media = null
      report()
    },
    /** File bài hát vừa được sửa trong FreeShow: chiếu bản mới, giữ chỗ. */
    async refresh(): Promise<void> {
      if (!now) return void (await shows.all())
      const fresh = await shows.find(now.show.id)
      if (!fresh || !now || fresh.id !== now.show.id || fresh === now.show || fresh.slides.length === 0) return
      now = { show: fresh, index: Math.min(now.index, fresh.slides.length - 1) }
      report()
    },
  }
}

export type OwnShowService = ReturnType<typeof createOwnShow>
