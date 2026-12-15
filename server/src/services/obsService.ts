// Điều khiển OBS: tự nối (lại) mỗi 3 giây, theo dõi cảnh + trạng thái phát, bắt đầu/dừng phát, đổi cảnh, mở OBS.
import { EventEmitter } from 'node:events'
import type { ObsState } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { disconnectedStatus } from './obsStatus'
import {
  OBS_AUTH_FAILED,
  obsErrorCode,
  safeDisconnect,
  sceneChangedSchema,
  sceneListEventSchema,
  sceneListSchema,
  streamStateEventSchema,
  streamStatusSchema,
  visibleScenes,
  waitForOutput,
  type ObsClient,
} from './obsClient'

const RECONNECT_MS = 3000
const STREAM_WAIT_MS = 10_000
const NOT_STREAMING = 'OBS không phát được. Trong OBS kiểm tra Settings (Cài đặt) → Stream (Luồng): Service phải là WHIP.'

export interface ObsServiceOptions {
  url: string
  password?: string
  createClient: () => ObsClient
  isObsRunning: () => Promise<boolean>
  launchObs: (onError: (error: Error) => void) => void
  now?: () => number
  reconnectMs?: number
  streamWaitMs?: number
}

type ObsData = Pick<ObsState, 'streaming' | 'startedAt' | 'scenes' | 'currentScene'>
const NO_DATA: ObsData = { streaming: false, startedAt: null, scenes: [], currentScene: null }

export function createObsService(options: ObsServiceOptions) {
  const { url, password, createClient, isObsRunning, launchObs, now = Date.now } = options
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
    candidate.on('ConnectionClosed', () => {
      if (client !== candidate) return
      client = null
      log.warn('Mất kết nối OBS (OBS đã tắt?)')
      void describeDisconnected()
    })
    candidate.on('StreamStateChanged', (data) => {
      const parsed = streamStateEventSchema.safeParse(data)
      if (!parsed.success) return
      const { outputActive, outputState = '' } = parsed.data
      set({ streaming: outputActive, startedAt: outputActive ? (state.startedAt ?? now()) : null })
      events.emit('output', outputActive, outputState)
    })
    candidate.on('CurrentProgramSceneChanged', (data) => {
      const parsed = sceneChangedSchema.safeParse(data)
      if (parsed.success) set({ currentScene: parsed.data.sceneName })
    })
    candidate.on('SceneListChanged', (data) => {
      const parsed = sceneListEventSchema.safeParse(data)
      if (parsed.success) set({ scenes: visibleScenes(parsed.data.scenes) })
    })
  }

  async function attempt(): Promise<void> {
    if (client || connecting) return
    connecting = true
    const candidate = createClient()
    try {
      await candidate.connect(url, password)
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
      if (authFailed) log.warn('OBS từ chối kết nối: sai mật khẩu (OBS_WS_PASSWORD trong .env)')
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
      await connected().call(requestType, requestData)
    } catch (error) {
      if (error instanceof ServiceError) throw error
      log.warn(`OBS từ chối lệnh ${requestType}: ${error instanceof Error ? error.message : String(error)}`)
      throw new ServiceError('conflict', 'OBS không làm theo lệnh. Thử lại sau vài giây.')
    }
  }

  return {
    getState: (): ObsState => state,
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
      await stopped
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
