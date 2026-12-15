import { useEffect, useState } from 'react'
import type { Dashboard } from '@shared/protocol'
import { controlService } from '@/services/serviceFactory'
import type { RevokeReason } from '@/services/types'

/** Dữ liệu trang điều khiển, tự cập nhật. `onRevoked` phải ổn định (useCallback). */
export function useDashboard(onRevoked: (reason: RevokeReason) => void): Dashboard | null {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  useEffect(() => controlService.subscribeDashboard(setDashboard, onRevoked), [onRevoked])
  return dashboard
}
