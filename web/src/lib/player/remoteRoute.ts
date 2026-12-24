// Người xem từ xa đi đường nào (Daniel chốt 24/12): thử nối thẳng tới máy chính trước (trễ thấp, không vòng qua Hồng Kông); mạng nào
// không nối thẳng được, hoặc nối được mà giật mãi, thì tự chuyển sang đường dự phòng (HLS qua Cloudflare, trễ hơn nhưng mượt).
import type { RemoteRoute } from '@shared/protocol'
import type { FailReason, PlayerStats } from './types'

/** Nối thẳng mà chừng này chưa ra hình: mạng này không nối thẳng được. */
export const DIRECT_MAX_MS = 9_000
/** Đang xem ngon mà rớt thì nối thẳng lại; rớt tới lần thứ mấy thì thôi. */
export const DIRECT_DROPS_MAX = 3
/** Nhìn lại chừng này giây gần nhất, giật từ một nửa trở lên là đổi đường. */
export const WEAK_WINDOW_MS = 20_000

export const firstRemoteRoute = (canDirect: boolean): RemoteRoute => (canDirect ? 'direct' : 'relay')

/**
 * Đường cho lần nối kế tiếp. `played`: lần vừa rồi đã ra hình chưa. `drops`: số lần đang xem mà rớt (kể cả lần này).
 * Nhà thờ chưa phát hoặc máy này mất mạng thì không phải lỗi của đường đang dùng: giữ nguyên.
 */
export function nextRemoteRoute(route: RemoteRoute, reason: FailReason, played: boolean, drops: number): RemoteRoute {
  if (route === 'relay' || reason === 'offline' || reason === 'network') return route
  return played && drops < DIRECT_DROPS_MAX ? 'direct' : 'relay'
}

/** Đếm lúc giật trong 20 giây gần nhất; `add` trả true khi phải đổi đường. */
export function createWeakMeter() {
  let samples: { at: number; weak: boolean }[] = []
  return {
    add(stats: Pick<PlayerStats, 'video' | 'network'>, now = Date.now()): boolean {
      samples.push({ at: now, weak: stats.video === 'poor' || stats.network === 'poor' })
      const enough = now - samples[0].at >= WEAK_WINDOW_MS
      samples = samples.filter((sample) => now - sample.at < WEAK_WINDOW_MS)
      return enough && samples.filter((sample) => sample.weak).length * 2 >= samples.length
    },
  }
}
