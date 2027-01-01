// Điều khiển OBS: tự nối (lại) mỗi 3 giây, theo dõi cảnh + trạng thái phát, bắt đầu/dừng phát, đổi cảnh, mở OBS.
import { EventEmitter } from 'node:events'
import type { ObsState } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { createObsCommands } from './obsCommands'
import { createObsGuard } from './obsGuard'
import type { ObsServiceOptions } from './obsServiceOptions'
import { disconnectedStatus, NO_DATA, OBS_PROBLEMS } from './obsStatus'
import { OBS_AUTH_FAILED, obsErrorCode, safeDisconnect, sceneListSchema, streamStatusSchema, visibleScenes, wireObsEvents, type ObsClient } from './obsClient'

const RECONNECT_MS = 3000
const STREAM_WAIT_MS = 10_000

export function createObsService(options: ObsServiceOptions) {
  const { url, getPassword, createClient, isObsRunning, launchObs, findObs = async () => 'obs64.exe', killObs = async () => {}, now = Date.now } = options
  const events = new EventEmitter<{ change: [ObsState]; output: [active: boolean, outputState: string] }>()
  let state: ObsState = { status: 'off', problem: null, installed: true, ...NO_DATA }
  let client: ObsClient | null = null
  let connecting = false
  let authFailed = false
  let launchFailed = false
  let launchedAt: number | null = null
  let runningSince: number | null = null
  let timer: NodeJS.Timeout | null = null
  let running = false
  let pinging = false
  const guard = createObsGuard(() => showHealth(), options.stuckMs)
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
  /** Còn nối mà lệnh không có trả lời: chưa phát thì coi như OBS hỏng, slide chuyển sang phần mềm tự vẽ; đang phát thì chỉ cảnh báo, không đụng gì. */
  function showHealth(): void {
    if (!client) return
    const hung = guard.isStuck()
    if (hung !== state.hung) log.warn(hung ? 'OBS không trả lời lệnh (bị treo?)' : 'OBS trả lời lại bình thường')
    const broken = hung && !state.streaming
    set({ hung, status: broken ? 'error' : 'ready', problem: broken ? OBS_PROBLEMS.hung : null })
  }
  /** Chưa nối được: cập nhật lý do (xem obsStatus.ts). */
  async function describeDisconnected(): Promise<void> {
    const at = now()
    runningSince = (await isObsRunning()) ? (runningSince ?? at) : null
    const installed = runningSince !== null || (await findObs()) !== null
    set({ ...disconnectedStatus({ now: at, authFailed, launchFailed, launchedAt, runningSince }), ...NO_DATA, installed })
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
        showHealth()
        events.emit('output', outputActive, outputState)
      },
      currentScene: (sceneName) => set({ currentScene: sceneName }),
      scenes: (scenes) => set({ scenes }),
    })
  }

  async function attempt(): Promise<void> {
    if (client || connecting) return
    connecting = true
    guard.reset()
    const candidate = createClient()
    try {
      await candidate.connect(url, await getPassword())
      wire(candidate)
      const scenes = sceneListSchema.parse(await guard.run(candidate.call('GetSceneList')))
      const stream = streamStatusSchema.parse(await guard.run(candidate.call('GetStreamStatus')))
      client = candidate
      authFailed = false
      launchFailed = false
      launchedAt = null
      const startedAt = stream.outputActive ? now() - (stream.outputDuration ?? 0) : null
      const currentScene = scenes.currentProgramSceneName ?? null
      set({ status: 'ready', problem: null, installed: true, hung: false, scenes: visibleScenes(scenes.scenes), currentScene, streaming: stream.outputActive, startedAt })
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
    else void ping()
    if (running) timer = setTimeout(() => void loop(), options.reconnectMs ?? RECONNECT_MS)
  }
  /** Hỏi thăm đều đặn: OBS treo lúc không ai bấm gì cũng phải biết. */
  async function ping(): Promise<void> {
    if (pinging || !client) return
    pinging = true
    await request('GetStats').catch(() => {})
    pinging = false
  }
  const request = async (type: string, data?: Record<string, unknown>): Promise<unknown> => guard.run(connected().call(type, data))
  function connected(): ObsClient {
    if (!client) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng. Bấm "Mở OBS" rồi thử lại.')
    // Đang treo thì báo ngay, không bắt từng nút chờ. Lúc đang phát vẫn thử: phải dừng phát được.
    if (guard.isStuck() && !state.streaming) throw new ServiceError('not-ready', OBS_PROBLEMS.hung)
    return client
  }
  const commands = createObsCommands({ check: connected, request, getState: () => state, onScene: (currentScene) => set({ currentScene }), onOutput, waitMs })

  async function launch(): Promise<ObsState> {
    if (client) return state
    const file = await findObs()
    const open = await isObsRunning()
    if (!file && !open) {
      set({ installed: false })
      throw new ServiceError('not-ready', OBS_PROBLEMS.notInstalled)
    }
    authFailed = false
    launchFailed = false
    launchedAt = now()
    if (file && !open) {
      launchObs((error) => {
        launchFailed = true
        log.error('Không mở được OBS', error)
        void describeDisconnected()
      }, file)
      log.info('Đang mở OBS…')
    }
    set({ status: 'starting', problem: null })
    void attempt()
    return state
  }

  return {
    getState: (): ObsState => state,
    /** Lệnh bất kỳ (lớp trình chiếu dùng): OBS chưa nối → ServiceError 503; lỗi của OBS giữ nguyên mã (vd 600). */
    request,
    batch: async (requests: Parameters<ObsClient['batch']>[0]): Promise<unknown> => guard.run(connected().batch(requests)),
    onChange(listener: (state: ObsState) => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
    ...commands,
    /** Mở OBS (hoặc thử nối lại nếu OBS đã mở). */
    launch,
    /** [Mở lại OBS]: tắt hẳn OBS đang treo rồi mở bản mới. Đang phát thì không bao giờ làm. */
    async restart(): Promise<ObsState> {
      if (state.streaming) throw new ServiceError('conflict', 'Đang phát sóng nên không mở lại OBS. Dừng phát trước.')
      const old = client
      client = null
      if (old) void safeDisconnect(old)
      log.info('Mở lại OBS theo yêu cầu')
      await killObs()
      for (let i = 0; i < 20 && (await isObsRunning()); i++) await new Promise((resolve) => setTimeout(resolve, 250))
      return launch()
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
