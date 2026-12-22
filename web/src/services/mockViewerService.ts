// Trang TV với dữ liệu giả. MockStatePanel dùng mockViewerControls để giả lập sự kiện từ server.
import type { ServerToViewerMessage } from '@shared/protocol'
import { MOCK_STANDBY } from '@/mocks/dashboardMock'
import { TICKER_PRESETS } from '@/mocks/tickerPresets'
import type { ViewerService } from './types'

const listeners = new Set<(msg: ServerToViewerMessage) => void>()
let streamOnline = true

function emit(msg: ServerToViewerMessage) {
  listeners.forEach((listener) => listener(msg))
}

export const mockViewerService: ViewerService = {
  connect(_hello, onMessage) {
    listeners.add(onMessage)
    const timer = setTimeout(
      () =>
        onMessage({
          type: 'state',
          streamOnline,
          standbyText: MOCK_STANDBY.look.text.text,
          standby: { ...MOCK_STANDBY, countdownTo: null, serverNow: Date.now() },
          ticker: null,
        }),
      300,
    )
    return {
      reportStatus() {
        // mock: không gửi đi đâu
      },
      close() {
        clearTimeout(timer)
        listeners.delete(onMessage)
      },
    }
  },
}

/** Nút giả lập cho MockStatePanel (chỉ dùng khi xem UI bằng dữ liệu giả). */
export const mockViewerControls = {
  setStreamOnline(online: boolean) {
    streamOnline = online
    emit({ type: 'stream:status', online })
  },
  showSampleTicker() {
    emit({
      type: 'ticker:show',
      ticker: { id: `mock-${Date.now()}`, text: TICKER_PRESETS[2], repeat: 2, startedAt: Date.now() },
    })
  },
  hideTicker() {
    emit({ type: 'ticker:hide' })
  },
}
