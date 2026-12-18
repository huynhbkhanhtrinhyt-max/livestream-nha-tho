import { describe, expect, it } from 'vitest'
import { createCameraObs } from './cameraObs'

/** OBS giả: có cảnh "Camera 1", lớp trình chiếu; GetSceneItemId của nguồn chưa có trong cảnh → lỗi 600. */
function setup(existing: { scenes?: string[]; inputs?: string[]; items?: string[] } = {}) {
  const calls: Array<[string, unknown]> = []
  const scenes = existing.scenes ?? ['Camera 1']
  const inputs = existing.inputs ?? ['Lời bài hát (tự động)']
  const items = new Set(existing.items ?? [])
  const request = async (type: string, data?: Record<string, unknown>) => {
    calls.push([type, data])
    if (type === 'GetSceneList') return { scenes: scenes.map((sceneName) => ({ sceneName })) }
    if (type === 'GetInputList') return { inputs: inputs.map((inputName) => ({ inputName })) }
    if (type === 'GetVideoSettings') return { baseWidth: 1920, baseHeight: 1080 }
    if (type === 'GetSceneItemId') {
      if (!items.has(`${String(data?.sceneName)}|${String(data?.sourceName)}`)) throw Object.assign(new Error('không có'), { code: 600 })
      return { sceneItemId: 1 }
    }
    if (type === 'RemoveScene') throw Object.assign(new Error('không có'), { code: 600 })
    return {}
  }
  const obs = createCameraObs({ request, viewUrl: (path) => `http://127.0.0.1/xem-camera/${path}` })
  return { obs, calls, types: () => calls.map(([t]) => t) }
}

const PHONE = { name: 'Điện thoại 1', path: 'cam1' }

describe('cameraObs', () => {
  it('điện thoại mới: tạo cảnh riêng, nguồn camera phủ kín (có tiếng), rồi lớp trình chiếu trên cùng', async () => {
    const { obs, calls } = setup()
    await obs.ensure(PHONE)
    expect(calls).toContainEqual(['CreateScene', { sceneName: 'Điện thoại 1' }])
    expect(calls).toContainEqual([
      'CreateInput',
      {
        sceneName: 'Điện thoại 1',
        inputName: 'Điện thoại 1 (camera)',
        inputKind: 'browser_source',
        inputSettings: {
          url: 'http://127.0.0.1/xem-camera/cam1',
          width: 1920,
          height: 1080,
          fps: 30,
          reroute_audio: true,
          shutdown: false,
        },
        sceneItemEnabled: true,
      },
    ])
    expect(calls.at(-1)).toEqual(['CreateSceneItem', { sceneName: 'Điện thoại 1', sourceName: 'Lời bài hát (tự động)', sceneItemEnabled: true }])
  })

  it('đã có đủ: chỉ cập nhật địa chỉ, không tạo trùng', async () => {
    const { obs, types } = setup({
      scenes: ['Camera 1', 'Điện thoại 1'],
      inputs: ['Lời bài hát (tự động)', 'Điện thoại 1 (camera)'],
      items: ['Điện thoại 1|Điện thoại 1 (camera)', 'Điện thoại 1|Lời bài hát (tự động)'],
    })
    await obs.ensure(PHONE)
    expect(types()).not.toContain('CreateScene')
    expect(types()).not.toContain('CreateInput')
    expect(types()).not.toContain('CreateSceneItem')
    expect(types()).toContain('SetInputSettings')
  })

  it('xoá điện thoại: bỏ cảnh + nguồn, OBS báo không có thì thôi', async () => {
    const { obs, types } = setup()
    await expect(obs.remove(PHONE)).resolves.toBeUndefined()
    expect(types()).toEqual(['RemoveScene', 'RemoveInput'])
  })
})
