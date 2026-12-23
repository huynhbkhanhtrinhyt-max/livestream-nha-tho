import { useEffect, useState } from 'react'
import type { Dashboard } from '@shared/protocol'
import { isLinkLost } from '@/lib/dashboardLink'
import { controlService } from '@/services/serviceFactory'
import type { RevokeReason } from '@/services/types'

/**
 * Dữ liệu trang điều khiển, tự cập nhật. `onRevoked` phải ổn định (useCallback).
 * `lost`: máy chính im quá lâu, `dashboard` là số liệu cũ. Đo bằng số liệu nhận được, không theo sự kiện đóng WebSocket: wifi
 * rớt thì trình duyệt có thể rất lâu mới báo đóng.
 */
export function useDashboard(onRevoked: (reason: RevokeReason) => void): { dashboard: Dashboard | null; lost: boolean } {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [lost, setLost] = useState(false)
  useEffect(() => {
    let lastAt = performance.now()
    const unsubscribe = controlService.subscribeDashboard((next) => {
      lastAt = performance.now()
      setDashboard(next)
      setLost(false)
    }, onRevoked)
    const timer = setInterval(() => setLost(isLinkLost(lastAt, performance.now())), 1000)
    return () => {
      clearInterval(timer)
      unsubscribe()
    }
  }, [onRevoked])
  return { dashboard, lost }
}
