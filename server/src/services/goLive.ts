// "Về hiện tại" (Daniel chốt 25/12): cho 1 máy, hoặc mọi máy cùng lúc. Bấm cho mọi máy thì chỉ gửi cho máy đang trễ từ NEAR_LIVE_MS:
// máy xem kiểu nhanh (0,2–0,5 giây) mà nhảy là phải nối lại, chớp hình vô ích. Máy chưa đo được trễ thì vẫn gửi.
import type { GoLiveResult, TvPresence } from '../../../shared/protocol'
import { ServiceError } from '../lib/serviceError'

export const NEAR_LIVE_MS = 1_000

export interface GoLiveDeps {
  list: () => TvPresence[]
  /** Gửi lệnh nhảy cho 1 máy; false = máy đó vừa rời. */
  send: (connId: string) => boolean
}

export function createGoLive({ list, send }: GoLiveDeps) {
  return {
    one(connId: string): GoLiveResult {
      if (!send(connId)) throw new ServiceError('conflict', 'Máy này vừa rời, không còn đang xem.')
      return { sent: 1, kept: 0 }
    },
    all(): GoLiveResult {
      const watching = list().filter((v) => v.state === 'playing' && v.connId)
      if (watching.length === 0) throw new ServiceError('conflict', 'Chưa có thiết bị nào đang xem.')
      const late = watching.filter((v) => (v.delayMs ?? NEAR_LIVE_MS) >= NEAR_LIVE_MS)
      const sent = late.filter((v) => send(v.connId ?? '')).length
      return { sent, kept: watching.length - late.length }
    },
  }
}

export type GoLive = ReturnType<typeof createGoLive>
