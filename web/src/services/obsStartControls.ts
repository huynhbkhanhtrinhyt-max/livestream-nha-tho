// Nút MỞ OBS VÀ PHÁT + Huỷ (29/12), [Mở lại OBS], sức máy chính (1/1/2027): phần của ControlService, tách riêng cho gọn (types.ts đã 200 dòng). Bản giả ở mockObsStart.ts.
import { openAndStartResultSchema, powerDetailSchema, type PowerDetail } from '@shared/protocol'
import { act, fetchAs } from './controlApi'

export interface ObsStartControls {
  /** Mở OBS, chờ sẵn sàng rồi phát. Trả `false` khi có người bấm Huỷ trong lúc chờ; không mở được thì ném câu báo lỗi. */
  openAndStart(): Promise<boolean>
  cancelOpenAndStart(): Promise<void>
  /** OBS bị treo: tắt hẳn rồi mở lại. Đang phát thì máy chính từ chối. */
  restartObs(): Promise<void>
  /** Card màn hình + phần mềm nào đang nặng; lần đầu mất khoảng 3 giây. */
  loadPower(): Promise<PowerDetail>
}

const PATH = '/obs/stream/open-and-start'

export const realObsStartControls: ObsStartControls = {
  openAndStart: async () => (await fetchAs(openAndStartResultSchema, 'POST', PATH)).started,
  cancelOpenAndStart: () => act('DELETE', PATH),
  restartObs: () => act('POST', '/obs/restart'),
  loadPower: () => fetchAs(powerDetailSchema, 'GET', '/power'),
}
