// Tự chiếu bài hát + ảnh / video nền của FreeShow khi FreeShow đang tắt (Daniel chốt 29/12). Ở đây chỉ nhớ đang ở bài nào, slide nào; hình do trang vẽ
// (ShowSlideView): lớp trong OBS, khung Xem live và cửa sổ máy chiếu. FreeShow đang mở thì không dùng tới (slideDeck.ts chọn).
// Từ 1/1/2027 chiếu cả bài PowerPoint bằng ảnh (`play`, lightDeck.ts).
import { existsSync } from 'node:fs'
import type { ProjectorApp, SlideDeck, SlideStep } from '../../../../shared/protocol'
import { ServiceError } from '../../lib/serviceError'
import { emptySlideInfo, type FreeshowSlideInfo } from './freeshowSlide'
import type { OwnShow, OwnSlide, ShowBackground, ShowFiles } from './showFiles'

const GONE = 'Không mở được bài này nữa. Chọn bài khác.'

export interface OwnShowDeps {
  shows: ShowFiles
  /** Slide đang chiếu; null = không chiếu gì (lyricsService.pushOwnShow). */
  onSlide: (info: FreeshowSlideInfo | null, app: ProjectorApp) => void
  exists?: (file: string) => boolean
}

export function createOwnShow({ shows, onSlide, exists = existsSync }: OwnShowDeps) {
  let now: { show: OwnShow; index: number } | null = null
  /** Ảnh / video bấm ở tab Media: nằm dưới chữ, giữ qua các bài không có nền riêng. */
  let media: ShowBackground | null = null
  /** Bài người vận hành đã tự chọn (hoặc tắt) nền: từ đó tới hết bài, nền ghi sẵn trong bài thua (Daniel báo 29/12: đổi bài là hết chỉnh được nền). */
  let chosenFor: string | null = null
  let last: string | null = null
  /** Lần tự chiếu thứ mấy (từ lúc bấm chiếu tới lúc thôi). */
  let run = 0
  let running = false

  const app = (): ProjectorApp => now?.show.app ?? 'freeshow'
  function report(): void {
    const on = now !== null || media !== null
    if (on && !running) run++
    running = on
    onSlide(now ? now.show.slides[now.index].info : media ? { ...emptySlideInfo(), hasBackground: true, showing: true } : null, app())
  }

  /** File nền ghi trong bài đã bị xoá / dời chỗ thì coi như bài không có nền, kẻo màn hình đen mà bấm Media cũng không đổi (gặp 29/12). */
  function background(): ShowBackground | null {
    if (now?.show.app === 'powerpoint') return now.show.slides[now.index].background // ảnh slide chính là nền
    const wanted = now && chosenFor !== now.show.id ? now.show.slides[now.index].background : null
    return wanted && exists(wanted.path) ? wanted : media
  }

  async function open(id: string): Promise<OwnShow> {
    const show = await shows.find(id)
    if (!show) throw new ServiceError('bad-request', GONE)
    if (show.slides.length === 0) throw new ServiceError('conflict', 'Bài này chưa có slide nào.')
    return show
  }

  return {
    active: (): boolean => now !== null || media !== null,
    app,
    /** Mã bài đang tự chiếu. */
    showId: (): string | null => now?.show.id ?? null,
    /** File PowerPoint đang chiếu bằng ảnh. */
    file: (): string | null => (now?.show.app === 'powerpoint' ? now.show.id : null),
    /** Chiếu 1 bài không có file .show: PowerPoint bằng ảnh, bảng bầu cử. Gọi lại với cùng mã bài là vẽ bản mới. */
    play(show: OwnShow, index: number): void {
      const first = show.slides.findIndex(({ hidden }) => !hidden)
      now = { show, index: index === 0 ? Math.max(first, 0) : Math.min(index, show.slides.length) - 1 }
      media = null
      report()
    },
    /** Số của lần tự chiếu này; 0 = không chiếu gì (ownCover.ts). */
    run: (): number => (running ? run : 0),
    /** Nền đang thấy, của bài hay của tab Media. */
    media: (): string | null => background()?.path ?? null,
    /** Slide để vẽ. */
    current(): OwnSlide | null {
      const slide = now?.show.slides[now.index]
      if (slide) return { ...slide, background: background() }
      return media ? { info: emptySlideInfo(), items: [], color: null, background: media } : null
    },
    /** Đổi khi đổi slide (trang mờ dần giữa 2 slide). */
    key: (): string => (now ? `${now.show.id}|${now.index}` : (media?.path ?? '')),

    async load(wanted: string): Promise<SlideDeck> {
      const all = await shows.all()
      const list = all.map(({ show }) => ({ id: show.id, name: show.name }))
      const newest = [...all].sort((a, b) => b.used - a.used)[0]?.show.id
      const id = [wanted, app() === 'freeshow' ? now?.show.id : null, last, newest].find((entry) => entry && all.some(({ show }) => show.id === entry))
      const show = all.find((entry) => entry.show.id === id)?.show
      if (!show) return { app: 'freeshow', showId: null, title: '', shows: list, slides: [] }
      return { app: 'freeshow', showId: show.id, title: show.name, shows: list, slides: show.slides.map(({ info }) => ({ text: info.text, group: info.group })) }
    },
    /** `index` đếm từ 1; 0 = từ đầu. */
    async show(id: string, index: number): Promise<void> {
      const show = await open(id)
      if (now?.show.id !== id) chosenFor = null
      now = { show, index: Math.min(Math.max(index, 1), show.slides.length) - 1 }
      last = id
      report()
    },
    step(step: SlideStep): void {
      if (!now) return
      const by = step === 'next' ? 1 : -1
      let index = now.index + by
      while (now.show.slides[index]?.hidden) index += by
      if (index < 0 || index >= now.show.slides.length) return // hết bài thì đứng yên, không tắt
      now = { ...now, index }
      report()
    },
    playMedia(file: ShowBackground): void {
      if (app() === 'powerpoint') now = null // ảnh slide che kín nền: chọn nền là thôi chiếu bài đó
      media = file
      chosenFor = now?.show.id ?? null
      report()
    },
    clearMedia(): void {
      if (app() === 'powerpoint' || !background()) return
      media = null
      chosenFor = now?.show.id ?? null
      report()
    },
    /** Thôi chiếu: bấm Dừng chiếu, hoặc PowerPoint / FreeShow vừa chiếu thay. */
    stop(): void {
      if (!now && !media) return
      now = null
      media = null
      chosenFor = null
      report()
    },
    /** File bài hát vừa được sửa trong FreeShow: chiếu bản mới, giữ chỗ. */
    async refresh(): Promise<void> {
      if (!now || now.show.app === 'powerpoint') return void (await shows.all())
      const fresh = await shows.find(now.show.id)
      if (!fresh || !now || fresh.id !== now.show.id || fresh === now.show || fresh.slides.length === 0) return
      now = { show: fresh, index: Math.min(now.index, fresh.slides.length - 1) }
      report()
    },
  }
}

export type OwnShowService = ReturnType<typeof createOwnShow>
