// Bảng slide của kiểu "Máy này" (Daniel chốt 26/12): 1 cửa cho cả PowerPoint và FreeShow. Chiếu xong thì slide lên live theo đường sẵn có
// (localSlides nhìn cửa sổ chiếu nằm trên cùng), ở đây không đụng tới OBS.
import type { DeckQuery, DeckShowBody, ProjectorApp, SlideDeck } from '../../../shared/protocol'
import { ServiceError } from '../lib/serviceError'
import type { FreeshowDeck } from './freeshow/freeshowDeck'
import type { FreeshowFilesService } from './freeshow/freeshowFiles'
import type { PowerpointDeck } from './powerpointDeck'
import type { FrontApp } from './projectors/localDevice'

export interface SlideDeckDeps {
  freeshow: FreeshowDeck
  powerpoint: PowerpointDeck
  freeshowFiles: Pick<FreeshowFilesService, 'playMedia'>
  /** Đang chọn kiểu "Máy này". */
  active: () => boolean
  /** Cửa sổ chiếu nằm trên cùng (localSlides.front). */
  front: () => FrontApp
  /** Máy 1 màn hình mà FreeShow chưa được chỉnh: bấm chiếu là nó báo lỗi. */
  freeshowBlocked: () => boolean
  /** Có máy chiếu: dời cửa sổ chính của FreeShow khỏi máy chiếu, không thì nó chiếu ngược về màn hình chính (cho-freeshow.ps1, 29/12). */
  moveFreeshowAside: () => Promise<void>
  /** Bảo FreeShow chiếu mà nó không mở cửa sổ nào: cho hiện nút [Chỉnh giúp FreeShow]. */
  freeshowRefused: (refused: boolean) => void
}

/** FreeShow mở cửa sổ chiếu mất ~1 giây. */
export const OPEN_WAIT_MS = 4_000
const OPEN_CHECK_MS = 200
const QUIT_WAIT_MS = 4_000

export function createSlideDeck({ freeshow, powerpoint, freeshowFiles, active, front, freeshowBlocked, moveFreeshowAside, freeshowRefused }: SlideDeckDeps) {
  const check = () => {
    if (!active()) throw new ServiceError('conflict', 'Bảng slide chỉ dùng khi chọn "Máy này".')
  }

  async function untilOpened(): Promise<void> {
    for (let waited = 0; front() === null; waited += OPEN_CHECK_MS) {
      if (waited >= OPEN_WAIT_MS) {
        freeshowRefused(true)
        throw new ServiceError('not-ready', 'FreeShow chưa mở được cửa sổ chiếu. Xem cách chỉnh ở cuối thẻ.')
      }
      await new Promise((resolve) => setTimeout(resolve, OPEN_CHECK_MS))
    }
    freeshowRefused(false)
  }

  /** Bảo FreeShow chiếu; cửa sổ chiếu của nó chưa mở thì mở. */
  async function onFreeshow(task: (opened: boolean) => Promise<void>): Promise<void> {
    if (freeshowBlocked() && front() !== 'freeshow') throw new ServiceError('conflict', 'Máy chỉ có 1 màn hình nên FreeShow chưa chiếu được. Bấm Chỉnh giúp FreeShow trước.')
    const opened = front() === 'freeshow'
    if (!opened) await moveFreeshowAside()
    await task(opened)
    if (!opened) await untilOpened()
  }

  return {
    async load({ app, show, fresh }: DeckQuery): Promise<SlideDeck> {
      check()
      return app === 'freeshow' ? freeshow.load(show) : powerpoint.load(show, fresh === '1')
    },
    /** Ảnh 1 slide PowerPoint (data URL). */
    async picture(show: string, index: number): Promise<string> {
      check()
      return powerpoint.picture(show, index)
    },
    async show({ app, showId, index }: DeckShowBody): Promise<void> {
      check()
      if (app === 'powerpoint') return powerpoint.show(showId, index)
      await onFreeshow((opened) => freeshow.show(showId, index, opened))
    },
    /** POST /api/lyrics/freeshow-media/:id/play: ảnh / video nền của FreeShow (29/12). */
    async playMedia(id: string): Promise<void> {
      check()
      await onFreeshow(async (opened) => {
        await freeshowFiles.playMedia(id)
        if (!opened) await freeshow.open()
      })
    },
    /** Tắt hệ thống live: đóng các bài PowerPoint đã mở ngầm. PowerPoint treo thì thôi, không chờ mãi. */
    async quit(): Promise<void> {
      if (!active()) return
      await Promise.race([powerpoint.quit().catch(() => {}), new Promise((resolve) => setTimeout(resolve, QUIT_WAIT_MS))])
    },
    async stop(app: ProjectorApp): Promise<void> {
      check()
      await (app === 'freeshow' ? freeshow : powerpoint).stop()
    },
  }
}

export type SlideDeckService = ReturnType<typeof createSlideDeck>
