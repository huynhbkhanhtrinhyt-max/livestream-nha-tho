import { describe, expect, it, vi } from 'vitest'
import type { ObsClient } from './obsClient'
import { LEVEL_STALE_MS, createStudioService, levelFromMeters, type StudioServiceDeps } from './studioService'

/** OBS giả: 2 nguồn tiếng, 1 camera (không có tiếng), lớp trình chiếu; chuyển cảnh Fade + Cut. */
function setup(prepared?: StudioServiceDeps['prepared']) {
  const calls: Array<[string, Record<string, unknown> | undefined]> = []
  const volumes: Record<string, number> = { 'Bàn mixer': -3, 'Điện thoại 1': -10 }
  let clock = 0
  const request = async (type: string, data?: Record<string, unknown>) => {
    calls.push([type, data])
    const name = String(data?.inputName ?? '')
    switch (type) {
      case 'GetInputList':
        return { inputs: ['Bàn mixer', 'Camera 1', 'Điện thoại 1', 'Lời bài hát (tự động)', '_nhac-phu'].map((inputName) => ({ inputName })) }
      case 'GetInputVolume':
        if (!(name in volumes)) throw Object.assign(new Error('không có tiếng'), { code: 604 })
        return { inputVolumeDb: volumes[name], inputVolumeMul: 1 }
      case 'GetInputMute':
        return { inputMuted: name === 'Điện thoại 1' }
      case 'GetSceneTransitionList':
        return {
          transitions: [
            { transitionName: 'Mờ dần', transitionKind: 'fade_transition' },
            { transitionName: 'Cắt', transitionKind: 'cut_transition' },
          ],
        }
      default:
        return {}
    }
  }
  const studio = createStudioService({ request, prepared, now: () => clock })
  const listeners = new Map<string, (data: unknown) => void>()
  const client: ObsClient = {
    connect: async () => ({}),
    disconnect: async () => {},
    call: async () => ({}),
    batch: async () => [],
    on: (event, listener) => void listeners.set(event, listener),
  }
  studio.attach(client)
  return { studio, calls, fire: (event: string, data: unknown) => listeners.get(event)?.(data), tick: (ms: number) => (clock += ms) }
}

describe('studioService', () => {
  it('bàn âm thanh chỉ có nguồn có tiếng, bỏ lớp trình chiếu và nguồn phụ "_"', async () => {
    const { studio } = setup()
    await studio.refresh()
    expect(studio.getState()).toEqual({
      audio: [
        { name: 'Bàn mixer', volumeDb: -3, muted: false },
        { name: 'Điện thoại 1', volumeDb: -10, muted: true },
      ],
      cameras: [],
    })
  })

  it('kéo âm lượng, tắt tiếng; nguồn lạ thì báo lỗi dễ hiểu', async () => {
    const { studio, calls } = setup()
    await studio.refresh()
    await studio.setAudio('Bàn mixer', { volumeDb: -6, muted: true })
    expect(calls).toContainEqual(['SetInputVolume', { inputName: 'Bàn mixer', inputVolumeDb: -6 }])
    expect(calls).toContainEqual(['SetInputMute', { inputName: 'Bàn mixer', inputMuted: true }])
    expect(studio.getState().audio[0]).toEqual({ name: 'Bàn mixer', volumeDb: -6, muted: true })
    await expect(studio.setAudio('Không có', { muted: true })).rejects.toThrow(/Không có nguồn tiếng/)
  })

  it('chuyển cảnh mờ dần 0,3 giây theo đúng tên chuyển cảnh trong OBS (kể cả tên tiếng Việt)', async () => {
    const { studio, calls } = setup()
    await studio.applyTransition('fade')
    expect(calls).toContainEqual(['SetCurrentSceneTransition', { transitionName: 'Mờ dần' }])
    expect(calls).toContainEqual(['SetCurrentSceneTransitionDuration', { transitionDuration: 300 }])
  })

  it('mức tiếng từ InputVolumeMeters, sự kiện OBS cập nhật bàn âm thanh', async () => {
    const { studio, fire } = setup()
    await studio.refresh()
    fire('InputVolumeMeters', { inputs: [{ inputName: 'Bàn mixer', inputLevelsMul: [[0.1, 1, 1], [0.05, 0.5, 0.5]] }] })
    expect(studio.levels()).toEqual([{ name: 'Bàn mixer', levelDb: -20, peakDb: 0 }])
    fire('InputMuteStateChanged', { inputName: 'Điện thoại 1', inputMuted: false })
    expect(studio.getState().audio[1].muted).toBe(false)
    studio.markDisconnected()
    expect(studio.getState()).toEqual({ audio: [], cameras: [] })
  })

  it('nguồn thôi gửi mức tiếng quá 2 giây (rút dây) hoặc không còn kênh nào thì bỏ khỏi danh sách mức tiếng', async () => {
    const { studio, fire, tick } = setup()
    await studio.refresh()
    fire('InputVolumeMeters', { inputs: [{ inputName: 'Bàn mixer', inputLevelsMul: [[0.1, 1, 1]] }] })
    tick(LEVEL_STALE_MS)
    expect(studio.levels()).toHaveLength(1)
    tick(1)
    expect(studio.levels()).toEqual([])
    fire('InputVolumeMeters', { inputs: [{ inputName: 'Bàn mixer', inputLevelsMul: [] }] })
    expect(studio.levels()).toEqual([])
  })

  it('nguồn vừa thêm được tắt tiếng đúng lúc đang đọc lại danh sách: không bị số cũ ghi đè', async () => {
    const { studio, fire } = setup()
    const reading = studio.refresh()
    fire('InputMuteStateChanged', { inputName: 'Bàn mixer', inputMuted: true })
    await reading
    expect(studio.getState().audio[0]).toEqual({ name: 'Bàn mixer', volumeDb: -3, muted: true })
  })

  it('chưa mở OBS: chỉnh được tiếng của video đã để sẵn; có OBS rồi thì theo OBS', async () => {
    const sound = { name: 'Mở đầu.mp4', volumeDb: 0, muted: true }
    const set = vi.fn()
    const { studio, calls } = setup({ list: () => [sound], set })
    expect(studio.getState().audio).toEqual([sound])
    await studio.setAudio('Mở đầu.mp4', { muted: false })
    expect(set).toHaveBeenCalledWith('Mở đầu.mp4', { muted: false })
    expect(calls).toEqual([])
    await studio.refresh()
    expect(studio.getState().audio.map(({ name }) => name)).toEqual(['Bàn mixer', 'Điện thoại 1'])
  })

  it('levelFromMeters: im lặng hẳn = -100 dB', () => {
    expect(levelFromMeters('x', [[0, 0, 0]])).toEqual({ name: 'x', levelDb: -100, peakDb: -100 })
  })
})
