import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSessionCleanup } from './sessionCleanup'

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

/** OBS giả: `scenes` = nguồn trong từng cảnh; mọi nguồn có trong cảnh nào đó đều nằm trong danh sách nguồn. */
function fakeObs(scenes: Record<string, string[]>, { failOn = '', hang = false } = {}) {
  const calls: string[] = []
  const request = vi.fn(async (type: string, data: Record<string, unknown> = {}) => {
    const name = String(data.inputName ?? data.sceneName ?? '')
    calls.push(name ? `${type}:${name}` : type)
    if (hang) return new Promise(() => {})
    if (name && name === failOn) throw new Error('OBS bận')
    switch (type) {
      case 'GetInputList':
        return { inputs: [...new Set(Object.values(scenes).flat())].map((inputName) => ({ inputName })) }
      case 'GetSceneList':
        return { scenes: Object.keys(scenes).map((sceneName) => ({ sceneName })) }
      case 'GetSceneItemList':
        return { sceneItems: (scenes[name] ?? []).map((sourceName) => ({ sourceName })) }
      case 'RemoveInput':
        for (const key of Object.keys(scenes)) scenes[key] = scenes[key].filter((n) => n !== name)
        return {}
      default:
        return {}
    }
  })
  return { request, calls }
}

const L = 'Lời bài hát (tự động)'

describe('sessionCleanup', () => {
  it('gỡ mọi nguồn điện thoại + Chrome cho live, và cảnh riêng kiểu cũ chỉ còn lớp tự động; nguồn khác giữ nguyên', async () => {
    const { request, calls } = fakeObs({
      Scene: ['Camera', 'Điện thoại 1 (camera)', 'Chrome cho live', L],
      'Điện thoại 2': ['Điện thoại 2 (camera)', L, '_HDMI hình (tự động)'],
      'Điện thoại 3': ['Điện thoại 3 (camera)', 'Bảng tên'],
    })
    const cleanup = createSessionCleanup({ request, obsReady: () => true, forgetCameras: () => 0 })
    await cleanup.cleanObs()
    expect(calls.filter((c) => c.startsWith('Remove'))).toEqual([
      'RemoveInput:Điện thoại 1 (camera)',
      'RemoveInput:Chrome cho live',
      'RemoveInput:Điện thoại 2 (camera)',
      'RemoveInput:Điện thoại 3 (camera)',
      'RemoveScene:Điện thoại 2',
    ])
  })

  it('OBS chưa nối: không gọi OBS', async () => {
    const { request } = fakeObs({ Scene: ['Chrome cho live'] })
    await createSessionCleanup({ request, obsReady: () => false, forgetCameras: () => 0 }).cleanObs()
    expect(request).not.toHaveBeenCalled()
  })

  it('1 nguồn gỡ lỗi: vẫn gỡ tiếp nguồn khác, không ném lỗi', async () => {
    const { request, calls } = fakeObs({ Scene: ['Điện thoại 1 (camera)', 'Chrome cho live'] }, { failOn: 'Điện thoại 1 (camera)' })
    await expect(createSessionCleanup({ request, obsReady: () => true, forgetCameras: () => 0 }).cleanObs()).resolves.toBeUndefined()
    expect(calls).toContain('RemoveInput:Chrome cho live')
  })

  it('OBS treo: thôi chờ sau thời hạn, không kẹt việc tắt hệ thống', async () => {
    const { request } = fakeObs({}, { hang: true })
    await expect(createSessionCleanup({ request, obsReady: () => true, forgetCameras: () => 0, timeoutMs: 10 }).cleanObs()).resolves.toBeUndefined()
  })

  it('tắt hệ thống: xoá hẳn danh sách điện thoại rồi gỡ nguồn trong OBS', async () => {
    const order: string[] = []
    const { request } = fakeObs({ Scene: ['Điện thoại 1 (camera)'] })
    const cleanup = createSessionCleanup({
      request: async (type, data) => {
        order.push(type)
        return request(type, data)
      },
      obsReady: () => true,
      forgetCameras: () => {
        order.push('forget')
        return 1
      },
    })
    await cleanup.endSession()
    expect(order[0]).toBe('forget')
    expect(order).toContain('RemoveInput')
  })
})
