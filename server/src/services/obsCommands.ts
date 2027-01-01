// Lệnh người vận hành bấm cho OBS: bắt đầu / dừng phát, đổi cảnh (tách khỏi obsService.ts cho gọn, 1/1/2027).
import type { ObsState } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { callInTime, waitForOutput } from './obsClient'

const NOT_STREAMING = 'OBS không phát được. Trong OBS kiểm tra Settings (Cài đặt) → Stream (Luồng): Service phải là WHIP.'
const NOT_STOPPED = 'OBS chưa dừng phát được. Bấm DỪNG PHÁT lại; vẫn không được thì bấm Stop Streaming (Dừng luồng) trong OBS.'

export interface ObsCommandsDeps {
  /** Ném lỗi khi OBS chưa sẵn sàng. */
  check: () => unknown
  request: (type: string, data?: Record<string, unknown>) => Promise<unknown>
  getState: () => ObsState
  onScene: (sceneName: string) => void
  onOutput: Parameters<typeof waitForOutput>[0]
  waitMs: number
}

export function createObsCommands({ check, request, getState, onScene, onOutput, waitMs }: ObsCommandsDeps) {
  async function call(requestType: string, requestData?: Record<string, unknown>): Promise<void> {
    try {
      await callInTime({ call: request }, waitMs, requestType, requestData)
    } catch (error) {
      if (error instanceof ServiceError) throw error
      log.warn(`OBS từ chối lệnh ${requestType}: ${error instanceof Error ? error.message : String(error)}`)
      throw new ServiceError('conflict', 'OBS không làm theo lệnh. Thử lại sau vài giây.')
    }
  }
  const streaming = () => getState().streaming

  return {
    async startStream(): Promise<ObsState> {
      check()
      if (streaming()) return getState()
      const started = waitForOutput(onOutput, true, waitMs, streaming)
      await call('StartStream')
      if (!(await started)) throw new ServiceError('conflict', NOT_STREAMING)
      return getState()
    },
    async stopStream(): Promise<ObsState> {
      check()
      if (!streaming()) return getState()
      const stopped = waitForOutput(onOutput, false, waitMs, streaming)
      await call('StopStream')
      if (!(await stopped)) throw new ServiceError('conflict', NOT_STOPPED)
      return getState()
    },
    async setScene(sceneName: string): Promise<ObsState> {
      check()
      if (!getState().scenes.includes(sceneName)) throw new ServiceError('bad-request', 'Không có cảnh này trong OBS')
      await call('SetCurrentProgramScene', { sceneName })
      onScene(sceneName)
      return getState()
    },
  }
}
