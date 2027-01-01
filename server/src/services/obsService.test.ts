import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ServiceError } from '../lib/serviceError'
import type { ObsClient } from './obsClient'
import { createObsService } from './obsService'
import { OBS_PROBLEMS, STARTUP_GRACE_MS } from './obsStatus'

/** OBS giả: nhớ lệnh đã gọi, phát sự kiện theo ý test. */
class FakeObs implements ObsClient {
  handlers = new Map<string, Array<(data: unknown) => void>>()
  calls: Array<[string, unknown]> = []
  connectError: unknown = null
  streaming = false
  async connect() {
    if (this.connectError) throw this.connectError
  }
  async disconnect() {}
  async call(type: string, data?: Record<string, unknown>) {
    this.calls.push([type, data])
    if (type === 'GetSceneList') {
      return {
        currentProgramSceneName: 'Camera 1',
        scenes: [
          { sceneName: '_Lời bài hát', sceneIndex: 0 },
          { sceneName: 'Camera 1', sceneIndex: 1 },
          { sceneName: 'Màn chờ', sceneIndex: 2 },
        ],
      }
    }
    if (type === 'GetStreamStatus') return { outputActive: this.streaming, outputDuration: 0 }
    return {}
  }
  async batch() {
    return []
  }
  on(event: string, listener: (data: unknown) => void) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), listener])
  }
  emit(event: string, data: unknown = {}) {
    this.handlers.get(event)?.forEach((listener) => listener(data))
  }
}

let fake: FakeObs
let obsRunning: boolean
let clock: number
const launchObs = vi.fn()

function makeService() {
  return createObsService({
    url: 'ws://127.0.0.1:4455',
    getPassword: async () => 'mat-khau-gia',
    createClient: () => fake,
    isObsRunning: async () => obsRunning,
    launchObs,
    now: () => clock,
    streamWaitMs: 200,
  })
}

beforeEach(() => {
  fake = new FakeObs()
  obsRunning = true
  clock = 1_000_000
  launchObs.mockReset()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

const settle = () => new Promise((resolve) => setTimeout(resolve, 10))

describe('obsService', () => {
  it('nối được: sẵn sàng, cảnh theo thứ tự OBS, ẩn cảnh tên bắt đầu bằng "_"', async () => {
    const obs = makeService()
    obs.start()
    await settle()
    expect(obs.getState()).toEqual({
      status: 'ready',
      problem: null,
      streaming: false,
      startedAt: null,
      scenes: ['Màn chờ', 'Camera 1'],
      currentScene: 'Camera 1',
      autoStart: false, installed: true, hung: false,
    })
    await obs.stop()
  })

  it('sai mật khẩu → lỗi có hướng dẫn', async () => {
    fake.connectError = Object.assign(new Error('Authentication failed'), { code: 4009 })
    const obs = makeService()
    obs.start()
    await settle()
    expect(obs.getState()).toMatchObject({ status: 'error', problem: OBS_PROBLEMS.auth })
    await obs.stop()
  })

  it('OBS chưa mở → off; OBS mở mà chưa bật WebSocket → đang mở, quá 15 giây thì báo lỗi', async () => {
    fake.connectError = Object.assign(new Error('connect ECONNREFUSED'), { code: -1 })
    obsRunning = false
    const obs = createObsService({ url: 'x', getPassword: async () => undefined, createClient: () => fake, isObsRunning: async () => obsRunning, launchObs, now: () => clock, reconnectMs: 5 })
    obs.start()
    await settle()
    expect(obs.getState().status).toBe('off')
    obsRunning = true
    await settle()
    expect(obs.getState().status).toBe('starting')
    clock += STARTUP_GRACE_MS + 1
    await settle()
    expect(obs.getState()).toMatchObject({ status: 'error', problem: OBS_PROBLEMS.noWebsocket })
    await obs.stop()
  })

  it('bắt đầu phát: gọi StartStream, chờ OBS báo đã phát', async () => {
    const obs = makeService()
    obs.start()
    await settle()
    const pending = obs.startStream()
    await settle()
    fake.emit('StreamStateChanged', { outputActive: true, outputState: 'OBS_WEBSOCKET_OUTPUT_STARTED' })
    await expect(pending).resolves.toMatchObject({ streaming: true, startedAt: clock })
    expect(fake.calls.map(([type]) => type)).toContain('StartStream')
    await obs.stop()
  })

  it('OBS không phát được (sai cài đặt Stream) → báo lỗi dễ hiểu', async () => {
    const obs = makeService()
    obs.start()
    await settle()
    const pending = obs.startStream()
    await settle()
    fake.emit('StreamStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED' })
    await expect(pending).rejects.toThrow(/Service phải là WHIP/)
    await obs.stop()
  })

  it('OBS đang tự nối lại luồng phát (OBS báo outputActive=false) → vẫn là đang phát, đồng hồ không về 0', async () => {
    const service = makeService()
    service.start()
    await vi.waitFor(() => expect(service.getState().status).toBe('ready'))
    fake.emit('StreamStateChanged', { outputActive: true, outputState: 'OBS_WEBSOCKET_OUTPUT_STARTED' })
    const { startedAt } = service.getState()
    clock += 60_000
    fake.emit('StreamStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_RECONNECTING' })
    expect(service.getState()).toMatchObject({ streaming: true, startedAt })
    fake.emit('StreamStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED' })
    expect(service.getState()).toMatchObject({ streaming: false, startedAt: null })
    await service.stop()
  })

  it('OBS nhận lệnh dừng mà không dừng → báo lỗi, không báo "đã dừng"', async () => {
    fake.streaming = true
    const service = makeService()
    service.start()
    await vi.waitFor(() => expect(service.getState().streaming).toBe(true))
    await expect(service.stopStream()).rejects.toMatchObject({ code: 'conflict' })
    expect(service.getState().streaming).toBe(true)
    await service.stop()
  })

  it('OBS treo, không trả lời lệnh → báo lỗi sau thời gian chờ (nút không bị khoá mãi)', async () => {
    fake.streaming = true
    const service = makeService()
    service.start()
    await vi.waitFor(() => expect(service.getState().streaming).toBe(true))
    fake.call = () => new Promise(() => {})
    await expect(service.stopStream()).rejects.toMatchObject({ code: 'not-ready' })
    await service.stop()
  })

  it('chưa nối OBS → lệnh báo "OBS chưa sẵn sàng" (503)', async () => {
    const obs = makeService()
    const error = await obs.startStream().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ServiceError)
    expect((error as ServiceError).httpStatus).toBe(503)
  })

  it('đổi cảnh: chỉ cảnh có trong OBS', async () => {
    const obs = makeService()
    obs.start()
    await settle()
    await expect(obs.setScene('Không có')).rejects.toThrow('Không có cảnh này trong OBS')
    await expect(obs.setScene('Màn chờ')).resolves.toMatchObject({ currentScene: 'Màn chờ' })
    expect(fake.calls).toContainEqual(['SetCurrentProgramScene', { sceneName: 'Màn chờ' }])
    fake.emit('CurrentProgramSceneChanged', { sceneName: 'Camera 1' })
    expect(obs.getState().currentScene).toBe('Camera 1')
    await obs.stop()
  })

  it('OBS tắt → off; bấm Mở OBS → mở OBS và hiện "đang mở"', async () => {
    const obs = makeService()
    obs.start()
    await settle()
    obsRunning = false
    fake.connectError = Object.assign(new Error('refused'), { code: -1 })
    fake.emit('ConnectionClosed')
    await settle()
    expect(obs.getState()).toMatchObject({ status: 'off', scenes: [] })
    await obs.launch()
    expect(launchObs).toHaveBeenCalledOnce()
    expect(obs.getState().status).toBe('starting')
    await obs.stop()
  })
})

describe('OBS bị treo / chưa cài (Daniel gặp 31/12: báo sẵn sàng mà OBS không làm gì)', () => {
  const build = (extra: Partial<Parameters<typeof createObsService>[0]> = {}) =>
    createObsService({ url: 'x', getPassword: async () => undefined, createClient: () => fake, isObsRunning: async () => obsRunning, launchObs, now: () => clock, reconnectMs: 10_000, streamWaitMs: 200, stuckMs: 30, ...extra })
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
  /** Lệnh `type` không trả lời tới khi gọi hàm trả về. */
  function hang(type: string): () => void {
    let free = () => {}
    const call = fake.call.bind(fake)
    fake.call = (name, data) => (name === type ? new Promise((resolve) => (free = () => resolve({}))) : call(name, data))
    return () => free()
  }

  it('lệnh không có trả lời: thôi báo sẵn sàng, lệnh sau báo lỗi ngay; OBS trả lời lại thì tự sẵn sàng', async () => {
    const free = hang('CreateInput')
    const obs = build()
    obs.start()
    await settle()
    await expect(obs.request('CreateInput')).rejects.toThrow(/không trả lời/)
    expect(obs.getState()).toMatchObject({ status: 'error', hung: true, problem: OBS_PROBLEMS.hung })
    await expect(obs.request('GetSceneList')).rejects.toThrow(/không trả lời/)
    free()
    await settle()
    expect(obs.getState()).toMatchObject({ status: 'ready', hung: false, problem: null })
    await obs.stop()
  })

  it('đang phát mà treo: chỉ cảnh báo, không coi là mất OBS, không cho mở lại', async () => {
    fake.streaming = true
    hang('CreateInput')
    const killObs = vi.fn(async () => {})
    const obs = build({ killObs })
    obs.start()
    await settle()
    await obs.request('CreateInput').catch(() => {})
    expect(obs.getState()).toMatchObject({ status: 'ready', hung: true, streaming: true })
    await expect(obs.restart()).rejects.toThrow(/Đang phát sóng/)
    expect(killObs).not.toHaveBeenCalled()
    await obs.stop()
  })

  it('bấm Mở lại OBS: tắt hẳn bản đang treo rồi mở bản mới', async () => {
    hang('CreateInput')
    const killObs = vi.fn(async () => void (obsRunning = false))
    const obs = build({ killObs })
    obs.start()
    await settle()
    await obs.request('CreateInput').catch(() => {})
    await obs.restart()
    expect(killObs).toHaveBeenCalledOnce()
    expect(launchObs).toHaveBeenCalledOnce()
    await wait(20)
    await obs.stop()
  })

  it('máy chưa cài OBS: nói rõ, bấm Mở OBS thì báo chứ không chờ mãi', async () => {
    obsRunning = false
    fake.connectError = new Error('không nối được')
    const obs = build({ findObs: async () => null })
    obs.start()
    await settle()
    expect(obs.getState()).toMatchObject({ status: 'off', installed: false })
    await expect(obs.launch()).rejects.toThrow(/chưa cài OBS/)
    expect(launchObs).not.toHaveBeenCalled()
    await obs.stop()
  })
})
