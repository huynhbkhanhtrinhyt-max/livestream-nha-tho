import { describe, expect, it, vi } from 'vitest'
import { createObsOverlay, LYRICS_INPUT_NAME } from './obsOverlay'

/** OBS giả: nhớ nguồn nào nằm trong cảnh nào, trả lỗi 600 giống obs-websocket khi không có. */
function fakeObs(initial: Record<string, string[]> = {}) {
  const scenes = new Map(Object.entries(initial))
  const inputs = new Set([...scenes.values()].flat())
  const calls: string[] = []
  const request = vi.fn(async (type: string, data: Record<string, unknown> = {}) => {
    calls.push(type)
    const scene = String(data.sceneName ?? '')
    switch (type) {
      case 'GetInputList':
        return { inputs: [...inputs].map((inputName) => ({ inputName })) }
      case 'GetVideoSettings':
        return { baseWidth: 1920, baseHeight: 1080 }
      case 'GetSceneItemId':
        if (scenes.get(scene)?.includes(String(data.sourceName))) return { sceneItemId: 1 }
        throw Object.assign(new Error('No source was found'), { code: 600 })
      case 'CreateInput':
        inputs.add(String(data.inputName))
        scenes.set(scene, [...(scenes.get(scene) ?? []), String(data.inputName)])
        return {}
      case 'CreateSceneItem':
        scenes.set(scene, [...(scenes.get(scene) ?? []), String(data.sourceName)])
        return {}
      default:
        return {}
    }
  })
  return { request, scenes, calls }
}

const URL = 'http://127.0.0.1/loi-bai-hat'

describe('obsOverlay', () => {
  it('chưa có: tạo Browser Source ở cảnh đầu rồi thêm vào các cảnh còn lại', async () => {
    const obs = fakeObs({ 'Camera 1': [], 'Màn chờ': [] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    expect(await overlay.ensure(['Camera 1', 'Màn chờ'])).toBe(2)
    expect(obs.scenes.get('Camera 1')).toEqual([LYRICS_INPUT_NAME])
    expect(obs.scenes.get('Màn chờ')).toEqual([LYRICS_INPUT_NAME])
    const create = obs.request.mock.calls.find(([type]) => type === 'CreateInput')?.[1]
    expect(create).toMatchObject({ inputKind: 'browser_source', inputSettings: { url: URL, width: 1920, height: 1080 } })
    expect(overlay.inObs()).toBe(true)
  })

  it('bấm lại nhiều lần không tạo trùng', async () => {
    const obs = fakeObs({ 'Camera 1': [LYRICS_INPUT_NAME], 'Màn chờ': [] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    expect(await overlay.ensure(['Camera 1', 'Màn chờ'])).toBe(1)
    expect(await overlay.ensure(['Camera 1', 'Màn chờ'])).toBe(0)
    expect(obs.calls.filter((c) => c === 'CreateInput')).toHaveLength(0)
  })

  it('refresh: đã có lớp lời bài hát thì sửa lại địa chỉ trang', async () => {
    const obs = fakeObs({ 'Camera 1': [LYRICS_INPUT_NAME] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    await overlay.refresh(['Camera 1'])
    expect(overlay.inObs()).toBe(true)
    expect(obs.request).toHaveBeenCalledWith('SetInputSettings', { inputName: LYRICS_INPUT_NAME, inputSettings: { url: URL } })
  })

  it('refresh: cảnh mới tạo chưa có lớp thì báo chưa có (hiện nút Thêm vào OBS); thêm xong thì đủ', async () => {
    const obs = fakeObs({ 'Camera 1': [LYRICS_INPUT_NAME], 'Camera 2': [] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    await overlay.refresh(['Camera 1', 'Camera 2'])
    expect(overlay.inObs()).toBe(false)
    await overlay.ensure(['Camera 1', 'Camera 2'])
    await overlay.refresh(['Camera 1', 'Camera 2'])
    expect(overlay.inObs()).toBe(true)
  })

  it('refresh gọi dồn: chỉ lấy kết quả lần sau cùng', async () => {
    const obs = fakeObs({ 'Camera 1': [LYRICS_INPUT_NAME], 'Camera 2': [] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    const first = overlay.refresh(['Camera 1', 'Camera 2'])
    const second = overlay.refresh(['Camera 1'])
    await Promise.all([first, second])
    expect(overlay.inObs()).toBe(true)
  })

  it('refresh: biết OBS đã có lớp lời bài hát chưa; mất OBS thì null', async () => {
    const onChange = vi.fn()
    const overlay = createObsOverlay({ request: fakeObs({ 'Camera 1': [] }).request, url: URL, onChange })
    await overlay.refresh(['Camera 1'])
    expect(overlay.inObs()).toBe(false)
    overlay.markDisconnected()
    expect(overlay.inObs()).toBeNull()
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('OBS chưa có cảnh nào thì báo lỗi dễ hiểu', async () => {
    const overlay = createObsOverlay({ request: fakeObs().request, url: URL })
    await expect(overlay.ensure([])).rejects.toThrow('chưa có cảnh')
  })
})
