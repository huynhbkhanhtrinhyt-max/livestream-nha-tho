// Nhận slide từ đâu + kiểu "Máy này": phần của ControlService, tách riêng cho gọn (types.ts đã 200 dòng, 26/12). Bản giả ở mockProjectors.ts + mockSlideDeck.ts.
import {
  deckPictureSchema,
  lyricsStateSchema,
  slideDeckSchema,
  type DeckShowBody,
  type HdmiSettingsPatch,
  type LocalSettingsPatch,
  type LyricsState,
  type ProjectorApp,
  type SlideDeck,
  type SlideSource,
  type SlideStep,
} from '@shared/protocol'
import { act, fetchAs } from './controlApi'

export interface SlideControls {
  /** Nhận slide qua mạng nội bộ, dây HDMI hay từ chính máy này. */
  setSlideSource(source: SlideSource): Promise<LyricsState>
  /** Đổi cài đặt hình HDMI: nguồn OBS, cách hiện. */
  updateHdmi(patch: HdmiSettingsPatch): Promise<LyricsState>
  /** Kiểu "Máy này": màn hình máy chiếu, cách hiện. */
  updateLocal(patch: LocalSettingsPatch): Promise<LyricsState>
  /** Chuyển slide PowerPoint / FreeShow đang chiếu trên máy chính. */
  stepSlide(step: SlideStep): Promise<void>
  /** Đóng FreeShow, bật API, máy 1 màn hình thì đặt cửa sổ chiếu ra ngoài màn hình, rồi mở lại (khoảng 10 giây). */
  fixFreeshow(): Promise<void>
  /** Bảng slide của kiểu "Máy này": mọi slide của 1 bài. `show` trống = bài đang chiếu / đang mở; `fresh`: chụp lại ảnh PowerPoint. */
  loadDeck(app: ProjectorApp, show: string, fresh: boolean): Promise<SlideDeck>
  /** Ảnh 1 slide PowerPoint (data URL). */
  deckPicture(show: string, index: number): Promise<string>
  /** Chiếu slide `index` (0 = bắt đầu chiếu từ đầu). */
  showDeck(body: DeckShowBody): Promise<void>
  stopDeck(app: ProjectorApp): Promise<void>
}

export const realSlideControls: SlideControls = {
  setSlideSource: (source) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/source', { source }),
  updateHdmi: (patch) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/hdmi', patch),
  updateLocal: (patch) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/local', patch),
  stepSlide: (step) => act('POST', '/lyrics/step', { step }),
  fixFreeshow: () => act('POST', '/lyrics/freeshow-fix'),
  loadDeck: (app, show, fresh) => fetchAs(slideDeckSchema, 'GET', `/lyrics/deck?${new URLSearchParams({ app, show, fresh: fresh ? '1' : '0' })}`),
  deckPicture: async (show, index) => (await fetchAs(deckPictureSchema, 'GET', `/lyrics/deck/picture?${new URLSearchParams({ show, index: String(index) })}`)).picture,
  showDeck: (body) => act('POST', '/lyrics/deck/show', body),
  stopDeck: (app) => act('POST', '/lyrics/deck/stop', { app }),
}
