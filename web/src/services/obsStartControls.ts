// Nút MỞ OBS VÀ PHÁT + Huỷ (29/12): phần của ControlService, tách riêng cho gọn (types.ts đã 200 dòng). Bản giả ở mockObsStart.ts.
import { openAndStartResultSchema } from '@shared/protocol'
import { act, fetchAs } from './controlApi'

export interface ObsStartControls {
  /** Mở OBS, chờ sẵn sàng rồi phát. Trả `false` khi có người bấm Huỷ trong lúc chờ; không mở được thì ném câu báo lỗi. */
  openAndStart(): Promise<boolean>
  cancelOpenAndStart(): Promise<void>
}

const PATH = '/obs/stream/open-and-start'

export const realObsStartControls: ObsStartControls = {
  openAndStart: async () => (await fetchAs(openAndStartResultSchema, 'POST', PATH)).started,
  cancelOpenAndStart: () => act('DELETE', PATH),
}
