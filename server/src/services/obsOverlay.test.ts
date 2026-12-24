import { describe, expect, it, vi } from 'vitest'
import type { ObsClient } from './obsClient'
import { createObsOverlay, LYRICS_INPUT_NAME } from './obsOverlay'

const L = LYRICS_INPUT_NAME

/** OBS giả: mỗi cảnh là danh sách nguồn từ dưới lên trên (vị trí = sceneItemIndex), lỗi 600 khi không có. */
function fakeObs(initial: Record<string, string[]> = {}, refuse = false) {
  const scenes = new Map(Object.entries(initial))
  const inputs = new Set([...scenes.values()].flat())
  const calls: string[] = []
  const itemId = (name: string) => [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
  const request = vi.fn(async (type: string, data: Record<string, unknown> = {}) => {
    calls.push(type)
    const scene = String(data.sceneName ?? '')
    const items = scenes.get(scene) ?? []
    switch (type) {
      case 'GetInputList':
        return { inputs: [...inputs].map((inputName) => ({ inputName })) }
      case 'GetVideoSettings':
        return { baseWidth: 1920, baseHeight: 1080 }
      case 'GetSceneItemId':
        if (items.includes(String(data.sourceName))) return { sceneItemId: itemId(String(data.sourceName)) }
        throw Object.assign(new Error('No source was found'), { code: 600 })
      case 'GetSceneItemTransform':
        return { sceneItemTransform: { positionX: 55, positionY: -96, width: 1885, height: 1060 } }
      case 'GetSceneItemList':
        return { sceneItems: items.map((sourceName, i) => ({ sourceName, sceneItemIndex: i, sceneItemId: itemId(sourceName) })) }
      case 'SetSceneItemIndex': {
        const name = items.find((n) => itemId(n) === data.sceneItemId) ?? ''
        const rest = items.filter((n) => n !== name)
        rest.splice(Number(data.sceneItemIndex), 0, name)
        scenes.set(scene, rest)
        return {}
      }
      case 'CreateInput':
        if (refuse) throw Object.assign(new Error('refused'), { code: 702 })
        inputs.add(String(data.inputName))
        scenes.set(scene, [...items, String(data.inputName)])
        return {}
      case 'CreateSceneItem':
        if (refuse) throw Object.assign(new Error('refused'), { code: 702 })
        scenes.set(scene, [...items, String(data.sourceName)])
        return {}
      default:
        return {}
    }
  })
  return { request, scenes, inputs, calls }
}

/** Client OBS giả: giữ listener để bắn sự kiện. */
function fakeClient() {
  const listeners = new Map<string, (data: unknown) => void>()
  const client = { on: (event: string, l: (data: unknown) => void) => void listeners.set(event, l) } as unknown as ObsClient
  return { client, fire: (event: string, data: unknown) => listeners.get(event)?.(data) }
}

const URL = 'http://127.0.0.1/loi-bai-hat'
const flush = () => new Promise((r) => setTimeout(r, 0))

describe('obsOverlay', () => {
  it('chưa có: tạo Browser Source ở cảnh đầu rồi thêm vào các cảnh còn lại', async () => {
    const obs = fakeObs({ 'Camera 1': [], 'Màn chờ': [] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    expect(await overlay.ensure(['Camera 1', 'Màn chờ'])).toBe(2)
    expect(obs.scenes.get('Camera 1')).toEqual([L])
    expect(obs.scenes.get('Màn chờ')).toEqual([L])
    const create = obs.request.mock.calls.find(([type]) => type === 'CreateInput')?.[1]
    expect(create).toMatchObject({ inputKind: 'browser_source', inputSettings: { url: URL, width: 1920, height: 1080 } })
    expect(overlay.inObs()).toBe(true)
  })

  it('bấm lại nhiều lần không tạo trùng', async () => {
    const obs = fakeObs({ 'Camera 1': [L], 'Màn chờ': [] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    expect(await overlay.ensure(['Camera 1', 'Màn chờ'])).toBe(1)
    expect(await overlay.ensure(['Camera 1', 'Màn chờ'])).toBe(0)
    expect(obs.calls.filter((c) => c === 'CreateInput')).toHaveLength(0)
  })

  it('refresh: OBS chưa có lớp (laptop 20/12) thì tự thêm vào mọi cảnh, không cần bấm', async () => {
    const obs = fakeObs({ 'Điện thoại 1': ['Điện thoại 1 (camera)'], Scene: ['Video Capture Device'] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    await overlay.refresh(['Điện thoại 1', 'Scene'])
    expect(obs.scenes.get('Điện thoại 1')).toEqual(['Điện thoại 1 (camera)', L])
    expect(obs.scenes.get('Scene')).toEqual(['Video Capture Device', L])
    expect(overlay.inObs()).toBe(true)
    expect(obs.request).toHaveBeenCalledWith('SetInputSettings', { inputName: L, inputSettings: expect.objectContaining({ url: URL }) })
  })

  it('refresh: lớp bị kéo lệch trong OBS (đêm lễ 24/12) thì đặt lại vừa khung và khoá, ở mọi cảnh', async () => {
    const obs = fakeObs({ 'Camera 1': [L], 'Màn chờ': [L] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    await overlay.refresh(['Camera 1', 'Màn chờ'])
    for (const sceneName of ['Camera 1', 'Màn chờ']) {
      const fit = expect.objectContaining({ positionX: 0, positionY: 0, boundsWidth: 1920, boundsHeight: 1080 })
      expect(obs.request).toHaveBeenCalledWith('SetSceneItemTransform', expect.objectContaining({ sceneName, sceneItemTransform: fit }))
      expect(obs.request).toHaveBeenCalledWith('SetSceneItemLocked', expect.objectContaining({ sceneName, sceneItemLocked: true }))
    }
  })

  it('refresh: lớp bị nguồn khác che thì đưa lên trên cùng', async () => {
    const obs = fakeObs({ 'Camera 1': ['Nền', L, 'Camera USB'] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    await overlay.refresh(['Camera 1'])
    expect(obs.scenes.get('Camera 1')).toEqual(['Nền', 'Camera USB', L])
  })

  it('có nguồn mới / đổi thứ tự trong cảnh (sự kiện OBS): đưa lớp lên trên cùng', async () => {
    const obs = fakeObs({ 'Camera 1': [L] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    const { client, fire } = fakeClient()
    overlay.attach(client)
    obs.scenes.set('Camera 1', [L, 'Camera mới']) // người kỹ thuật thêm nguồn trong OBS
    fire('SceneItemCreated', { sceneName: 'Camera 1', sourceName: 'Camera mới' })
    await flush()
    expect(obs.scenes.get('Camera 1')).toEqual(['Camera mới', L])
    obs.scenes.set('Camera 1', [L, 'Camera mới']) // kéo lớp xuống dưới
    fire('SceneItemListReindexed', { sceneName: 'Camera 1' })
    await flush()
    expect(obs.scenes.get('Camera 1')).toEqual(['Camera mới', L])
    fire('SceneItemCreated', { lạ: 1 }) // dữ liệu lạ: bỏ qua
  })

  it('lớp bị xoá khỏi 1 cảnh giữa buổi (Daniel chốt 22/12): tự thêm lại vào cảnh đó, nằm trên cùng', async () => {
    const obs = fakeObs({ 'Camera 1': ['Camera', L], 'Camera 2': ['Máy chiếu', L] })
    const overlay = createObsOverlay({ request: obs.request, url: URL, readdDelayMs: 0 })
    const { client, fire } = fakeClient()
    overlay.attach(client)
    await overlay.refresh(['Camera 1', 'Camera 2'])
    obs.scenes.set('Camera 1', ['Camera']) // người vận hành xoá lớp khỏi cảnh trong OBS
    fire('SceneItemRemoved', { sceneName: 'Camera 1', sourceName: L, sceneItemId: 1 })
    await vi.waitFor(() => expect(obs.scenes.get('Camera 1')).toEqual(['Camera', L]))
    expect(obs.scenes.get('Camera 2')).toEqual(['Máy chiếu', L])
  })

  it('xoá hẳn nguồn lớp trong OBS: tạo lại + thêm vào mọi cảnh; xoá nguồn khác thì không làm gì', async () => {
    const obs = fakeObs({ 'Camera 1': ['Camera', L], 'Camera 2': ['Máy chiếu', L] })
    const overlay = createObsOverlay({ request: obs.request, url: URL, readdDelayMs: 0 })
    const { client, fire } = fakeClient()
    overlay.attach(client)
    await overlay.refresh(['Camera 1', 'Camera 2'])
    obs.calls.length = 0
    fire('InputRemoved', { inputName: 'Camera' })
    await new Promise((r) => setTimeout(r, 5))
    expect(obs.calls).toEqual([])
    obs.inputs.delete(L)
    obs.scenes.set('Camera 1', ['Camera'])
    obs.scenes.set('Camera 2', ['Máy chiếu'])
    fire('InputRemoved', { inputName: L })
    await vi.waitFor(() => expect(obs.scenes.get('Camera 2')).toEqual(['Máy chiếu', L]))
    expect(obs.scenes.get('Camera 1')).toEqual(['Camera', L])
    expect(overlay.inObs()).toBe(true)
  })

  it('refresh gọi dồn: chạy lần lượt, không tạo nguồn trùng', async () => {
    const obs = fakeObs({ 'Camera 1': [], 'Camera 2': [] })
    const overlay = createObsOverlay({ request: obs.request, url: URL })
    await Promise.all([overlay.refresh(['Camera 1', 'Camera 2']), overlay.refresh(['Camera 1', 'Camera 2'])])
    expect(obs.calls.filter((c) => c === 'CreateInput')).toHaveLength(1)
    expect(obs.scenes.get('Camera 2')).toEqual([L])
    expect(overlay.inObs()).toBe(true)
  })

  it('OBS từ chối thêm: báo chưa có (hiện nút Thêm vào OBS); mất OBS thì null', async () => {
    const onChange = vi.fn()
    const overlay = createObsOverlay({ request: fakeObs({ 'Camera 1': [] }, true).request, url: URL, onChange })
    await overlay.refresh(['Camera 1'])
    expect(overlay.inObs()).toBe(false)
    overlay.markDisconnected()
    expect(overlay.inObs()).toBeNull()
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('OBS chưa nối (lệnh lỗi): chưa biết', async () => {
    const request = vi.fn(async () => {
      throw new Error('OBS chưa mở')
    })
    const overlay = createObsOverlay({ request, url: URL })
    await overlay.refresh(['Camera 1'])
    expect(overlay.inObs()).toBeNull()
  })

  it('OBS chưa có cảnh nào thì báo lỗi dễ hiểu', async () => {
    const overlay = createObsOverlay({ request: fakeObs().request, url: URL })
    await expect(overlay.ensure([])).rejects.toThrow('chưa có cảnh')
  })
})
