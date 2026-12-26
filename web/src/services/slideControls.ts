// Nhận slide từ đâu + kiểu "Máy này": phần của ControlService, tách riêng cho gọn (types.ts đã 200 dòng, 26/12). Bản giả ở mockProjectors.ts.
import { lyricsStateSchema, type HdmiSettingsPatch, type LocalSettingsPatch, type LyricsState, type SlideSource, type SlideStep } from '@shared/protocol'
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
  /** Máy 1 màn hình: đóng FreeShow, đặt cửa sổ chiếu ra ngoài màn hình, mở lại (khoảng 10 giây). */
  fixFreeshow(): Promise<void>
}

export const realSlideControls: SlideControls = {
  setSlideSource: (source) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/source', { source }),
  updateHdmi: (patch) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/hdmi', patch),
  updateLocal: (patch) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/local', patch),
  stepSlide: (step) => act('POST', '/lyrics/step', { step }),
  fixFreeshow: () => act('POST', '/lyrics/freeshow-fix'),
}
