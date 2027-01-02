// Bảng slide của kiểu "Máy này" (Daniel chốt 26/12): 1 cửa cho cả PowerPoint và FreeShow. Chiếu xong thì slide lên live theo đường sẵn có
// (localSlides nhìn cửa sổ chiếu nằm trên cùng), ở đây không đụng tới OBS.
import type { DeckQuery, DeckShowBody, ProjectorApp, SlideDeck } from '../../../shared/protocol'
import { ServiceError } from '../lib/serviceError'
import type { FreeshowDeck } from './freeshow/freeshowDeck'
import type { FreeshowFilesService } from './freeshow/freeshowFiles'
import { OWN_COVER_MS } from './freeshow/ownCover'
import type { OwnShowService } from './freeshow/ownShow'
import type { OwnShow } from './freeshow/showFiles'
import type { PowerpointDeck } from './powerpointDeck'
import type { FrontApp } from './projectors/localDevice'

export interface SlideDeckDeps {
  freeshow: FreeshowDeck
  powerpoint: PowerpointDeck
  freeshowFiles: Pick<FreeshowFilesService, 'playMedia'>
  /** Tự chiếu bài FreeShow lúc FreeShow đang tắt (Daniel chốt 29/12). */
  own: Pick<OwnShowService, 'active' | 'app' | 'load' | 'show' | 'play' | 'stop'>
  /** Kiểu "Nhẹ máy" (1/1/2027): bài này ở dạng ảnh; null = chiếu bằng PowerPoint thật. Là game mà chưa đồng ý chiếu bằng ảnh thì ném câu nhắc. */
  asPictures: (showId: string, agreed: boolean) => Promise<OwnShow | null>
  /** FreeShow đang mở trên máy chính: chiếu qua nó. */
  freeshowOpen: () => boolean
  /** Đang chọn kiểu "Máy này". */
  active: () => boolean
  /** Cửa sổ chiếu của PowerPoint / FreeShow nằm trên cùng (localSlides.appFront). */
  front: () => FrontApp
  /** Máy 1 màn hình mà FreeShow chưa được chỉnh: bấm chiếu là nó báo lỗi. */
  freeshowBlocked: () => boolean
  /** Có máy chiếu: dời cửa sổ chính của FreeShow khỏi máy chiếu, không thì nó chiếu ngược về màn hình chính (cho-freeshow.ps1, 29/12). */
  moveFreeshowAside: () => Promise<void>
  /** Giữ nguyên hình trên máy chiếu trong lúc `task` đổi slide PowerPoint sang FreeShow, xong thì tan dần (man-che.ps1, 31/12). */
  behindCover: (task: () => Promise<void>) => Promise<void>
  /** Cửa sổ chiếu của FreeShow còn mở ở dưới slide PowerPoint: đưa lên ngay dưới tấm che. false = nó chưa mở. */
  raiseFreeshow: () => Promise<boolean>
  /** Bảo FreeShow chiếu mà nó không mở cửa sổ nào: cho hiện nút [Chỉnh giúp FreeShow]. */
  freeshowRefused: (refused: boolean) => void
}

/** FreeShow mở cửa sổ chiếu mất ~1 giây. */
export const OPEN_WAIT_MS = 4_000
const OPEN_CHECK_MS = 200
const QUIT_WAIT_MS = 4_000
/** Bài hát phủ kín rồi, OBS cũng đã tắt hình máy chiếu ở dưới (OWN_COVER_MS), mới dừng slide PowerPoint phía sau: sớm hơn là loé màn hình nền. */
export const COVER_MS = OWN_COVER_MS + 300
/** Cửa sổ chiếu của FreeShow vừa mở còn trống: chờ nó vẽ xong mới bỏ tấm che. */
export const DRAW_MS = 500

export function createSlideDeck({ freeshow, powerpoint, freeshowFiles, own, asPictures, freeshowOpen, active, front, freeshowBlocked, moveFreeshowAside, behindCover, raiseFreeshow, freeshowRefused }: SlideDeckDeps) {
  let stopping: NodeJS.Timeout | undefined
  /** Phần mềm còn nằm phía sau bài tự chiếu, chờ dừng. */
  let behind: ProjectorApp | null = null
  const stopBehind = async () => void (await (behind === 'freeshow' ? freeshow : powerpoint).stop().catch(() => {}))
  const check = () => {
    if (!active()) throw new ServiceError('conflict', 'Bảng slide chỉ dùng khi chọn "Máy này".')
  }

  async function untilOpened(): Promise<void> {
    for (let waited = 0; front() === null || front() === 'powerpoint'; waited += OPEN_CHECK_MS) {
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
    if (opened) return task(true)
    if (front() !== 'powerpoint') {
      await moveFreeshowAside()
      await task(false)
      return untilOpened()
    }
    const drawn = () => new Promise((resolve) => setTimeout(resolve, DRAW_MS))
    await behindCover(async () => {
      await moveFreeshowAside()
      // Đổi bài lúc cửa sổ của nó còn nằm dưới, chờ vẽ xong rồi mới đưa lên. Chưa có cửa sổ thì mới bảo nó mở.
      await task(true)
      await drawn()
      if (!(await raiseFreeshow())) {
        await freeshow.open()
        await drawn()
      }
      await untilOpened()
    })
  }

  /** Phần mềm tự chiếu, đè lên slide PowerPoint (hoặc FreeShow) đang có, rồi mới dừng phần mềm đó. */
  async function onOwn(task: () => Promise<void>): Promise<void> {
    await task()
    const now = front()
    if (!now) return
    behind = now
    clearTimeout(stopping)
    stopping = setTimeout(() => {
      stopping = undefined
      if (own.active()) void stopBehind()
    }, COVER_MS)
  }

  return {
    async load({ app, show, fresh }: DeckQuery): Promise<SlideDeck> {
      check()
      if (app === 'powerpoint') {
        const deck = await powerpoint.load(show, fresh === '1')
        // Vừa xoá ảnh cũ của bài đang chiếu: chụp lại ngay, không thì qua slide là màn đen.
        if (fresh === '1' && deck.showId && own.active() && own.app() === 'powerpoint') await asPictures(deck.showId, true)
        return deck
      }
      return freeshowOpen() ? freeshow.load(show) : own.load(show)
    },
    /** Ảnh 1 slide PowerPoint (data URL). */
    async picture(show: string, index: number): Promise<string> {
      check()
      return powerpoint.picture(show, index)
    },
    async show({ app, showId, index, asPicture = false }: DeckShowBody): Promise<void> {
      check()
      if (app === 'freeshow' && !freeshowOpen()) return onOwn(() => own.show(showId, index))
      const pictures = app === 'powerpoint' ? await asPictures(showId, asPicture) : null
      if (pictures) return onOwn(async () => own.play(pictures, index))
      if (app === 'powerpoint') await powerpoint.show(showId, index, own.active())
      else await onFreeshow((opened) => freeshow.show(showId, index, opened))
      own.stop() // slide mới đã nằm sẵn phía dưới, cửa sổ của phần mềm mờ dần đi là thấy
    },
    /** Bảng bầu cử (voteService.ts): lên hình như bài tự chiếu. */
    async playOwn(show: OwnShow): Promise<void> {
      check()
      await onOwn(async () => own.play(show, 1))
    },
    /** POST /api/lyrics/freeshow-media/:id/play: ảnh / video nền của FreeShow (29/12). */
    async playMedia(id: string): Promise<void> {
      check()
      if (!freeshowOpen()) return onOwn(() => freeshowFiles.playMedia(id))
      await onFreeshow(async (opened) => {
        await freeshowFiles.playMedia(id)
        if (!opened) await freeshow.open()
      })
      own.stop()
    },
    /** Tắt hệ thống live: đóng các bài PowerPoint đã mở ngầm. PowerPoint treo thì thôi, không chờ mãi. */
    async quit(): Promise<void> {
      if (!active()) return
      await Promise.race([powerpoint.quit().catch(() => {}), new Promise((resolve) => setTimeout(resolve, QUIT_WAIT_MS))])
    },
    async stop(app: ProjectorApp): Promise<void> {
      check()
      if (own.active() && own.app() === app) {
        // Slide còn chờ ở phía sau: dừng luôn, không thì nó hiện ra lại.
        if (stopping) await stopBehind()
        clearTimeout(stopping)
        stopping = undefined
        return own.stop()
      }
      await (app === 'freeshow' ? freeshow : powerpoint).stop()
    },
  }
}

export type SlideDeckService = ReturnType<typeof createSlideDeck>
