// Trạng thái chung của trang điều khiển giả (mock): dashboard trong bộ nhớ + người nghe. Dùng bởi
// mockControlService.ts và mockControlFeatures.ts.
import type { Dashboard } from '@shared/protocol'
import { followSlide } from '@/mocks/cameraWindowMock'
import { createInitialDashboard } from '@/mocks/dashboardMock'
import { readScenario } from '@/mocks/scenario'

export const delay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms))
const params = new URLSearchParams(window.location.search)
export const scenario = readScenario(window.location.search)
/** ?pin=1: giả lập đang mở trên máy khác (phải nhập PIN) dù đang ở localhost. */
export const isMainPc = ['localhost', '127.0.0.1'].includes(window.location.hostname) && params.get('pin') !== '1'
/** Mã phiên của máy đang mở trang (ID tĩnh). */
export const MOCK_SESSION_ID = 'mock-may-nay'

let dashboard: Dashboard = createInitialDashboard(scenario, { sessionId: MOCK_SESSION_ID, isMainPc })
export const listeners = new Set<(d: Dashboard) => void>()

export const getDashboard = (): Dashboard => dashboard

export function update(change: (d: Dashboard) => Dashboard): void {
  dashboard = followSlide(change(dashboard))
  // ?server=lost: máy chính im từ giây thứ 5 (thử dòng "không trả lời" ở đầu trang).
  if (scenario.serverLost && performance.now() > 5000) return
  listeners.forEach((listener) => listener(dashboard))
}
