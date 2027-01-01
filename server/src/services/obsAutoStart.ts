// Nút MỞ OBS VÀ PHÁT (Daniel chốt 29/12, khi tắt công tắc "Tự mở OBS"): mở OBS, chờ nối được và dựng xong nguồn (liveObsEvents) rồi mới bắt đầu
// phát. Trong lúc chờ bấm Huỷ được; tắt hệ thống hoặc đóng cửa sổ phần mềm thì cũng thôi, không để tự lên sóng khi không còn ai ngồi máy.
import type { ObsState } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import type { ObsService } from './obsService'
import { OBS_PROBLEMS } from './obsStatus'

/** Máy chậm mở OBS có thể tới gần 1 phút. */
export const OPEN_WAIT_MS = 90_000
const NOT_OPENED = 'OBS mở lâu quá nên chưa phát. Chờ tới khi thấy "OBS đã sẵn sàng" rồi bấm BẮT ĐẦU PHÁT.'

export interface ObsAutoStartDeps {
  obs: Pick<ObsService, 'getState' | 'launch' | 'startStream' | 'onChange'>
  /** Lần dựng nguồn sau khi OBS vừa nối đã xong chưa (wireObsState). */
  settled: () => Promise<void>
  /** Máy chủ hình đang chạy: không có nó thì phát cũng không ai xem được. */
  hostUp: () => boolean
  onChange: () => void
  waitMs?: number
}

export function createObsAutoStart({ obs, settled, hostUp, onChange, waitMs = OPEN_WAIT_MS }: ObsAutoStartDeps) {
  let cancelWaiting: (() => void) | null = null

  /** `false` = bấm Huỷ. Lỗi chắc chắn không tự hết (sai mật khẩu, không có OBS) thì báo ngay, còn lại chờ hết giờ. */
  function untilReady(): Promise<boolean> {
    return new Promise((resolve, reject) => {
      const finish = (act: () => void) => {
        clearTimeout(timer)
        stopListening()
        act()
      }
      const check = ({ status, problem }: ObsState) => {
        if (status === 'ready') finish(() => resolve(true))
        else if (problem === OBS_PROBLEMS.auth || problem === OBS_PROBLEMS.cannotLaunch || problem === OBS_PROBLEMS.hung) finish(() => reject(new ServiceError('not-ready', problem)))
      }
      const timer = setTimeout(() => finish(() => reject(new ServiceError('not-ready', obs.getState().problem ?? NOT_OPENED))), waitMs)
      const stopListening = obs.onChange(check)
      cancelWaiting = () => finish(() => resolve(false))
      check(obs.getState())
    })
  }

  return {
    /** Đang chờ OBS mở để tự phát. */
    pending: (): boolean => cancelWaiting !== null,
    cancel(): void {
      if (!cancelWaiting) return
      const stop = cancelWaiting
      cancelWaiting = null
      stop()
      onChange()
    },
    /** POST /api/obs/stream/open-and-start: trả về khi đã phát, đã huỷ, hoặc ném câu báo lỗi. */
    async start(): Promise<{ started: boolean }> {
      if (cancelWaiting) throw new ServiceError('conflict', 'Đang mở OBS rồi, mở xong sẽ tự phát.')
      if (!hostUp()) throw new ServiceError('not-ready', 'Máy chủ hình chưa chạy. Tắt hệ thống live rồi bấm biểu tượng để bật lại.')
      let going = true
      cancelWaiting = () => (going = false)
      onChange()
      try {
        await obs.launch()
        if (going) going = await untilReady()
        if (going) {
          cancelWaiting = () => (going = false)
          await settled()
        }
        if (!going) {
          log.info('Đã huỷ: không tự phát khi OBS mở xong')
          return { started: false }
        }
        await obs.startStream()
        return { started: true }
      } finally {
        cancelWaiting = null
        onChange()
      }
    },
  }
}

export type ObsAutoStart = ReturnType<typeof createObsAutoStart>
