// Phần mock của nút MỞ OBS VÀ PHÁT (cùng chữ ký với obsStartControls.ts): OBS giả mở 3 giây rồi tự phát, bấm Huỷ thì OBS vẫn mở mà không phát.
import type { ObsStartControls } from './obsStartControls'
import { getDashboard, update } from './mockStore'
import { ServiceError, type ControlService } from './types'

const setAutoStart = (autoStart: boolean) => update((d) => ({ ...d, obs: { ...d.obs, autoStart } }))

export function createMockObsStart(obs: Pick<ControlService, 'launchObs' | 'startStream'>): ObsStartControls {
  return {
    async openAndStart() {
      if (getDashboard().obs.autoStart) throw new ServiceError('Đang mở OBS rồi, mở xong sẽ tự phát.')
      setAutoStart(true)
      await obs.launchObs()
      while (getDashboard().obs.autoStart && getDashboard().obs.status !== 'ready') await new Promise((resolve) => setTimeout(resolve, 200))
      if (!getDashboard().obs.autoStart) return false
      setAutoStart(false)
      await obs.startStream()
      return true
    },
    async cancelOpenAndStart() {
      setAutoStart(false)
    },
  }
}
