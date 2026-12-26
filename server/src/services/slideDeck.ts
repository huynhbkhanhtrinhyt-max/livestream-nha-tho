// Bảng slide của kiểu "Máy này" (Daniel chốt 26/12): 1 cửa cho cả PowerPoint và FreeShow. Chiếu xong thì slide lên live theo đường sẵn có
// (localSlides nhìn cửa sổ chiếu nằm trên cùng), ở đây không đụng tới OBS.
import type { DeckQuery, DeckShowBody, ProjectorApp, SlideDeck } from '../../../shared/protocol'
import { ServiceError } from '../lib/serviceError'
import type { FreeshowDeck } from './freeshow/freeshowDeck'
import type { PowerpointDeck } from './powerpointDeck'
import type { FrontApp } from './projectors/localDevice'

export interface SlideDeckDeps {
  freeshow: FreeshowDeck
  powerpoint: PowerpointDeck
  /** Đang chọn kiểu "Máy này". */
  active: () => boolean
  /** Cửa sổ chiếu nằm trên cùng (localSlides.front). */
  front: () => FrontApp
  /** Máy 1 màn hình mà FreeShow chưa được chỉnh: bấm chiếu là nó báo lỗi. */
  freeshowBlocked: () => boolean
}

export function createSlideDeck({ freeshow, powerpoint, active, front, freeshowBlocked }: SlideDeckDeps) {
  const check = () => {
    if (!active()) throw new ServiceError('conflict', 'Bảng slide chỉ dùng khi chọn "Máy này".')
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
      if (freeshowBlocked() && front() !== 'freeshow') throw new ServiceError('conflict', 'Máy chỉ có 1 màn hình nên FreeShow chưa chiếu được. Bấm Chỉnh giúp FreeShow trước.')
      return freeshow.show(showId, index, front() === 'freeshow')
    },
    async stop(app: ProjectorApp): Promise<void> {
      check()
      await (app === 'freeshow' ? freeshow : powerpoint).stop()
    },
  }
}

export type SlideDeckService = ReturnType<typeof createSlideDeck>
