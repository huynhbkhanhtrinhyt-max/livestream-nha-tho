// Điều khiển OBS: tự nối (lại) mỗi 3 giây, theo dõi cảnh + trạng thái phát, bắt đầu/dừng phát, đổi cảnh, mở OBS.
import { EventEmitter } from 'node:events'
import type { ObsState } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { disconnectedStatus, NO_DATA } from './obsStatus'
import { callInTime, OBS_AUTH_FAILED, obsErrorCode, safeDisconnect, sceneListSchema, streamStatusSchema, visibleScenes, waitForOutput, wireObsEvents, type ObsClient } from './obsClient'

const RECONNECT_MS = 3000
const STREAM_WAIT_MS = 10_000
const NOT_STREAMING = 'OBS không phát được. Trong OBS kiểm tra Settings (Cài đặt) → Stream (Luồng): Service phải là WHIP.'
const NOT_STOPPED = 'OBS chưa dừng phát được. Bấm DỪNG PHÁT lại; vẫn không được thì bấm Stop Streaming (Dừng luồng) trong OBS.'

export interface ObsServiceOptions {
  url: string
  /** Hỏi mỗi lần nối: Cài đặt trên web → .env → tự đọc cấu hình OBS (settingsService.obsPassword). */
  getPassword: () => Promise<string | undefined>
  createClient: () => ObsClient
  isObsRunning: () => Promise<boolean>
  launchObs: (onError: (error: Error) => void) => void
  now?: () => number
  reconnectMs?: number
  streamWaitMs?: number
}

export function createObsService(options: ObsServiceOptions) {
  const { url, getPassword, createClient, isObsRunning, launchObs, now = Date.now } = options
  const events = new EventEmitter<{ change: [ObsState]; output: [active: boolean, outputState: string] }>()
  let state: ObsState = { status: 'off', problem: null, ...NO_DATA }
  let client: ObsClient | null = null
  let connecting = false
  let authFailed = false
  let launchFailed = false
  let launchedAt: number | null = null
  let runningSince: number | null = null
  let timer: NodeJS.Timeout | null = null
  let running = false
  const waitMs = options.streamWaitMs ?? STREAM_WAIT_MS
  const onOutput = (listener: (active: boolean, outputState: string) => void) => {
    events.on('output', listener)
    return () => events.off('output', listener)
  }

  function set(patch: Partial<ObsState>): void {
    const next = { ...state, ...patch }
    if (JSON.stringify(next) === JSON.stringify(state)) return
    state = next
    events.emit('change', state)
  }
  /** Chưa nối được: cập nhật lý do (xem obsStatus.ts). */
  async function describeDisconnected(): Promise<void> {
    const at = now()
    runningSince = (await isObsRunning()) ? (runningSince ?? at) : null
    set({ ...disconnectedStatus({ now: at, authFailed, launchFailed, launchedAt, runningSince }), ...NO_DATA })
  }

  function wire(candidate: ObsClient): void {
    wireObsEvents(candidate, {
      closed: () => {
        if (client !== candidate) return
        client = null
        log.warn('Mất kết nối OBS (OBS đã tắt?)')
        void describeDisconnected()
      },
      streamState: (outputActive, outputState) => {
        set({ streaming: outputActive, startedAt: outputActive ? (state.startedAt ?? now()) : null })
        events.emit('output', outputActive, outputState)
      },
      currentScene: (sceneName) => set({ currentScene: sceneName }),
      scenes: (scenes) => set({ scenes }),
    })
  }

  async function attempt(): Promise<void> {
    if (client || connecting) return
    connecting = true
    const candidate = createClient()
    try {
      await candidate.connect(url, await getPassword())
      wire(candidate)
      const scenes = sceneListSchema.parse(await candidate.call('GetSceneList'))
      const stream = streamStatusSchema.parse(await candidate.call('GetStreamStatus'))
      client = candidate
      authFailed = false
      launchFailed = false
      launchedAt = null
      const startedAt = stream.outputActive ? now() - (stream.outputDuration ?? 0) : null
      const currentScene = scenes.currentProgramSceneName ?? null
      set({ status: 'ready', problem: null, scenes: visibleScenes(scenes.scenes), currentScene, streaming: stream.outputActive, startedAt })
      log.info('Đã nối được OBS')
    } catch (error) {
      authFailed = obsErrorCode(error) === OBS_AUTH_FAILED
      if (authFailed) log.warn('OBS từ chối kết nối: sai mật khẩu (màn hình điều khiển → Cài đặt → Mật khẩu OBS)')
      await safeDisconnect(candidate)
      await describeDisconnected()
    } finally {
      connecting = false
    }
  }

  async function loop(): Promise<void> {
    if (!client) await attempt()
    if (running) timer = setTimeout(() => void loop(), options.reconnectMs ?? RECONNECT_MS)
  }
  function connected(): ObsClient {
    if (!client) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng. Bấm "Mở OBS" rồi thử lại.')
    return client
  }
  async function call(requestType: string, requestData?: Record<string, unknown>): Promise<void> {
    try {
      await callInTime(connected(), waitMs, requestType, requestData)
    } catch (error) {
      if (error instanceof ServiceError) throw error
      log.warn(`OBS từ chối lệnh ${requestType}: ${error instanceof Error ? error.message : String(error)}`)
      throw new ServiceError('conflict', 'OBS không làm theo lệnh. Thử lại sau vài giây.')
    }
  }

  return {
    getState: (): ObsState => state,
    /** Lệnh bất kỳ (lớp trình chiếu dùng): OBS chưa nối → ServiceError 503; lỗi của OBS giữ nguyên mã (vd 600). */
    request: (type: string, data?: Record<string, unknown>): Promise<unknown> => connected().call(type, data),
    batch: (requests: Parameters<ObsClient['batch']>[0]): Promise<unknown> => connected().batch(requests),
    onChange(listener: (state: ObsState) => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
    async startStream(): Promise<ObsState> {
      if (connected() && state.streaming) return state
      const started = waitForOutput(onOutput, true, waitMs, () => state.streaming)
      await call('StartStream')
      if (!(await started)) throw new ServiceError('conflict', NOT_STREAMING)
      return state
    },
    async stopStream(): Promise<ObsState> {
      if (connected() && !state.streaming) return state
      const stopped = waitForOutput(onOutput, false, waitMs, () => state.streaming)
      await call('StopStream')
      if (!(await stopped)) throw new ServiceError('conflict', NOT_STOPPED)
      return state
    },
    async setScene(sceneName: string): Promise<ObsState> {
      connected()
      if (!state.scenes.includes(sceneName)) throw new ServiceError('bad-request', 'Không có cảnh này trong OBS')
      await call('SetCurrentProgramScene', { sceneName })
      set({ currentScene: sceneName })
      return state
    },
    /** Mở OBS (hoặc thử nối lại nếu OBS đã mở). */
    async launch(): Promise<ObsState> {
      if (client) return state
      authFailed = false
      launchFailed = false
      launchedAt = now()
      if (!(await isObsRunning())) {
        launchObs((error) => {
          launchFailed = true
          log.error('Không mở được OBS', error)
          void describeDisconnected()
        })
        log.info('Đang mở OBS…')
      }
      set({ status: 'starting', problem: null })
      void attempt()
      return state
    },
    /** Đổi mật khẩu OBS trong Cài đặt: ngắt kết nối cũ, nối lại ngay bằng mật khẩu mới. */
    async reconnect(): Promise<void> {
      const current = client
      client = null
      authFailed = false
      if (current) await safeDisconnect(current)
      void attempt()
    },
    start(): void {
      if (running) return
      running = true
      void loop()
    },
    async stop(): Promise<void> {
      running = false
      if (timer) clearTimeout(timer)
      timer = null
      const current = client
      client = null
      if (current) await safeDisconnect(current)
    },
  }
}

export type ObsService = ReturnType<typeof createObsService>
