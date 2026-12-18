// Dòng báo mất kết nối / kết nối kém cho từng nơi phát (Facebook, YouTube). Hàm thuần để test được.
import type { InternetState, RestreamStatus } from '@shared/protocol'
import type { ConnectionTone } from './ConnectionNote'

export interface RestreamNote {
  tone: ConnectionTone
  text: string
}

/**
 * Đang phát lên Facebook/YouTube mà internet mất hoặc chậm thì báo thêm 1 dòng dưới tên.
 * (Đang tự thử lại thì dòng trạng thái của chính nơi phát đã báo đỏ rồi, không báo lặp ở đây.)
 */
export function describeRestreamNote(status: RestreamStatus, internet: InternetState): RestreamNote | null {
  if (!status.configured || status.state !== 'running') return null
  if (internet === 'down') {
    return { tone: 'lost', text: 'Mất kết nối Internet: Facebook/YouTube đang bị gián đoạn. Kiểm tra dây mạng/wifi của nhà thờ.' }
  }
  if (internet === 'slow') {
    return { tone: 'weak', text: 'Kết nối kém: Internet chậm, Facebook/YouTube có thể bị giật.' }
  }
  return null
}
