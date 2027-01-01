import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ObsState } from '../../../shared/protocol'
import { createObsAutoStart } from './obsAutoStart'
import { NO_DATA, OBS_PROBLEMS } from './obsStatus'

function setup({ hostUp = true, waitMs = 1_000 } = {}) {
  let state: ObsState = { status: 'off', problem: null, ...NO_DATA, installed: true }
  const listeners = new Set<(state: ObsState) => void>()
  const set = (patch: Partial<ObsState>) => {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener(state))
  }
  let build: () => void = () => {}
  const built = new Promise<void>((resolve) => (build = resolve))
  const obs = {
    getState: () => state,
    launch: vi.fn(async () => {
      set({ status: 'starting' })
      return state
    }),
    startStream: vi.fn(async () => state),
    onChange: (listener: (state: ObsState) => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
  const auto = createObsAutoStart({ obs, settled: () => built, hostUp: () => hostUp, onChange: () => {}, waitMs })
  return { auto, obs, set, build: () => build(), listeners }
}
const soon = () => new Promise((resolve) => setTimeout(resolve, 5))

beforeEach(() => void vi.spyOn(console, 'log').mockImplementation(() => {}))

describe('obsAutoStart (MỞ OBS VÀ PHÁT)', () => {
  it('chờ OBS sẵn sàng VÀ dựng xong nguồn rồi mới phát', async () => {
    const { auto, obs, set, build, listeners } = setup()
    const done = auto.start()
    expect(auto.pending()).toBe(true)
    await expect(auto.start()).rejects.toThrow(/Đang mở OBS rồi/)
    await soon()
    set({ status: 'ready' })
    await soon()
    expect(obs.startStream).not.toHaveBeenCalled()
    build()
    await expect(done).resolves.toEqual({ started: true })
    expect(auto.pending()).toBe(false)
    expect(listeners.size).toBe(0)
  })

  it('bấm Huỷ lúc đang mở hoặc lúc đang dựng nguồn: không bao giờ phát', async () => {
    const first = setup()
    const waiting = first.auto.start()
    await soon()
    first.auto.cancel()
    await expect(waiting).resolves.toEqual({ started: false })
    first.set({ status: 'ready' })
    const second = setup()
    const building = second.auto.start()
    await soon()
    second.set({ status: 'ready' })
    await soon()
    second.auto.cancel()
    second.build()
    await expect(building).resolves.toEqual({ started: false })
    expect(first.obs.startStream).not.toHaveBeenCalled()
    expect(second.obs.startStream).not.toHaveBeenCalled()
  })

  it('sai mật khẩu OBS thì báo ngay; mở quá lâu thì thôi; máy chủ hình tắt thì không mở', async () => {
    const wrong = setup()
    const failed = expect(wrong.auto.start()).rejects.toThrow(OBS_PROBLEMS.auth)
    await soon()
    wrong.set({ status: 'error', problem: OBS_PROBLEMS.auth })
    await failed
    const slow = setup({ waitMs: 20 })
    await expect(slow.auto.start()).rejects.toThrow(/mở lâu quá/)
    expect(slow.auto.pending()).toBe(false)
    const down = setup({ hostUp: false })
    await expect(down.auto.start()).rejects.toThrow(/Máy chủ hình/)
    expect(down.obs.launch).not.toHaveBeenCalled()
  })
})
