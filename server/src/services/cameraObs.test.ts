import { describe, expect, it } from 'vitest'
import { createCameraObs } from './cameraObs'

/** OBS giả: có cảnh "Camera 1" + lớp trình chiếu; `inputs` = nguồn đã có trong OBS. */
function setup(existing: { inputs?: string[] } = {}) {
  const calls: Array<[string, unknown]> = []
  const inputs = existing.inputs ?? ['Lời bài hát (tự động)']
  const request = async (type: string, data?: Record<string, unknown>) => {
    calls.push([type, data])
    if (type === 'GetInputList') return { inputs: inputs.map((inputName) => ({ inputName })) }
    if (type === 'GetVideoSettings') return { baseWidth: 1920, baseHeight: 1080 }
    if (type === 'RemoveScene') throw Object.assign(new Error('không có'), { code: 600 })
    return {}
  }
  const obs = createCameraObs({ request, viewUrl: (path) => `http://127.0.0.1/xem-camera/${path}` })
  return { obs, calls, types: () => calls.map(([t]) => t) }
}

const PHONE = { name: 'Điện thoại 1', path: 'cam1' }
const SETTINGS = { url: 'http://127.0.0.1/xem-camera/cam1', width: 1920, height: 1080, fps: 30, reroute_audio: true, shutdown: false }

describe('cameraObs', () => {
  it('điện thoại mới: thêm nguồn camera (phủ kín, có tiếng) vào CẢNH ĐANG PHÁT, đang ẩn; không tạo cảnh riêng', async () => {
    const { obs, calls, types } = setup()
    expect(await obs.ensure(PHONE, 'Camera 1')).toBe('added')
    expect(calls).toContainEqual([
      'CreateInput',
      { sceneName: 'Camera 1', inputName: 'Điện thoại 1 (camera)', inputKind: 'browser_source', inputSettings: SETTINGS, sceneItemEnabled: false },
    ])
    expect(types()).not.toContain('CreateScene')
    expect(types()).not.toContain('CreateSceneItem')
  })

  it('đã có nguồn: chỉ cập nhật địa chỉ, không thêm vào cảnh khác', async () => {
    const { obs, calls, types } = setup({ inputs: ['Lời bài hát (tự động)', 'Điện thoại 1 (camera)'] })
    expect(await obs.ensure(PHONE, 'Camera 2')).toBe('updated')
    expect(calls).toContainEqual(['SetInputSettings', { inputName: 'Điện thoại 1 (camera)', inputSettings: SETTINGS }])
    expect(types()).not.toContain('CreateInput')
    expect(types()).not.toContain('CreateSceneItem')
  })

  it('chưa biết cảnh đang phát: không thêm gì', async () => {
    const { obs, types } = setup()
    expect(await obs.ensure(PHONE, null)).toBe('skipped')
    expect(types()).not.toContain('CreateInput')
  })

  it('OBS vừa nối: điện thoại lỗi không chặn điện thoại sau', async () => {
    const calls: string[] = []
    const request = async (type: string, data?: Record<string, unknown>) => {
      calls.push(`${type}:${String(data?.inputName ?? '')}`)
      if (type === 'GetInputList') return { inputs: [] }
      if (type === 'GetVideoSettings') return { baseWidth: 1280, baseHeight: 720 }
      if (type === 'CreateInput' && data?.inputName === 'Điện thoại 1 (camera)') throw new Error('OBS bận')
      return {}
    }
    const obs = createCameraObs({ request, viewUrl: (path) => `http://127.0.0.1/xem-camera/${path}` })
    await obs.ensureAll([PHONE, { name: 'Điện thoại 2', path: 'cam2' }], 'Camera 1')
    expect(calls).toContain('CreateInput:Điện thoại 2 (camera)')
  })

  it('xoá điện thoại: bỏ nguồn (mọi cảnh) + cảnh riêng kiểu cũ, OBS báo không có thì thôi', async () => {
    const { obs, types } = setup()
    await expect(obs.remove(PHONE)).resolves.toBeUndefined()
    expect(types()).toEqual(['RemoveInput', 'RemoveScene'])
  })
})
