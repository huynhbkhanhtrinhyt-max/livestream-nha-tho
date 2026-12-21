import { describe, expect, it, vi } from 'vitest'
import { LIVE_CHROME_SOURCE } from '../../../shared/protocol'
import { ServiceError } from '../lib/serviceError'
import { createLiveChrome, METHOD_WGC, pickNewWindow, PRIORITY_SAME_EXE } from './liveChrome'

const NORMAL = 'Gmail - Google Chrome:Chrome_WidgetWin_1:chrome.exe'
const UNTITLED = 'Untitled - Google Chrome:Chrome_WidgetWin_1:chrome.exe'
const YOUTUBE = 'YouTube - Google Chrome:Chrome_WidgetWin_1:chrome.exe'
const EDGE = 'Điều khiển · Live Nhà Thờ:Chrome_WidgetWin_1:msedge.exe'

interface FakeOptions {
  inputs?: string[]
  inScene?: boolean
  desktop?: { name: string | null; muted: boolean }
  /** Danh sách cửa sổ OBS trả ở mỗi lần hỏi (lần cuối lặp lại). */
  windows?: string[][]
  /** Cửa sổ nguồn đang chụp (GetInputSettings). */
  currentWindow?: string
  failOn?: string
}

function setup(options: FakeOptions = {}, scene: string | null = 'Camera 1', chrome: string | null = 'C:/chrome.exe') {
  let windowCalls = 0
  let clock = 0
  const request = vi.fn(async (type: string, _data?: Record<string, unknown>): Promise<unknown> => {
    if (type === options.failOn) throw new Error('OBS từ chối')
    switch (type) {
      case 'GetInputList':
        return { inputs: (options.inputs ?? []).map((inputName) => ({ inputName })) }
      case 'GetSpecialInputs':
        return { desktop1: options.desktop?.name ?? null, desktop2: null }
      case 'GetInputMute':
        return { inputMuted: options.desktop?.muted ?? false }
      case 'CreateInput':
        return { inputUuid: 'u1', sceneItemId: 7 }
      case 'CreateSceneItem':
        return { sceneItemId: 8 }
      case 'GetVideoSettings':
        return { baseWidth: 1920, baseHeight: 1080 }
      case 'GetInputSettings':
        return { inputKind: 'window_capture', inputSettings: options.currentWindow ? { window: options.currentWindow } : {} }
      case 'GetSceneItemId':
        if (options.inScene) return { sceneItemId: 3 }
        throw Object.assign(new Error('Không có'), { code: 600 })
      case 'GetInputPropertiesListPropertyItems': {
        const lists = options.windows ?? [[]]
        const list = lists[Math.min(windowCalls++, lists.length - 1)]
        return { propertyItems: [{ itemValue: '' }, ...list.map((itemValue) => ({ itemValue, itemName: itemValue }))] }
      }
      default:
        return {}
    }
  })
  const launch = vi.fn()
  const live = createLiveChrome({
    request,
    currentScene: () => scene,
    findChrome: () => chrome,
    launch,
    sleep: async (ms) => {
      clock += ms
    },
    now: () => clock,
  })
  const calls = (type: string) => request.mock.calls.filter(([t]) => t === type).map(([, data]) => data)
  return { live, request, launch, calls }
}

describe('pickNewWindow', () => {
  it('chỉ lấy cửa sổ Chrome mới đã vào YouTube', () => {
    expect(pickNewWindow([NORMAL], [NORMAL, EDGE, UNTITLED])).toBeNull()
    expect(pickNewWindow([NORMAL], [NORMAL, UNTITLED, YOUTUBE])).toBe(YOUTUBE)
    expect(pickNewWindow([YOUTUBE], [YOUTUBE])).toBeNull()
  })

  it('Chrome thường đang mở YouTube (cùng tiêu đề) → vẫn nhận ra cửa sổ thứ 2 là cửa sổ mới', () => {
    expect(pickNewWindow([YOUTUBE], [YOUTUBE, YOUTUBE])).toBe(YOUTUBE)
  })
})

describe('liveChrome.open', () => {
  it('máy chưa cài Chrome → báo lỗi, không đụng OBS', async () => {
    const { live, request } = setup({}, 'Camera 1', null)
    await expect(live.open()).rejects.toBeInstanceOf(ServiceError)
    expect(request).not.toHaveBeenCalled()
  })

  it('OBS chưa sẵn sàng → vẫn mở Chrome, báo no-obs', async () => {
    const { live, launch, request } = setup({}, null)
    const result = await live.open()
    expect(result).toMatchObject({ source: 'no-obs', scene: null })
    expect(launch).toHaveBeenCalledWith('C:/chrome.exe')
    expect(request).not.toHaveBeenCalled()
  })

  it('chưa có nguồn → tạo Window Capture ẩn trong cảnh đang phát, co vừa khung, rồi trỏ vào cửa sổ Chrome mới', async () => {
    const { live, calls, launch } = setup({ desktop: { name: 'Desktop Audio', muted: false }, windows: [[NORMAL], [NORMAL, UNTITLED], [NORMAL, YOUTUBE]] })
    const result = await live.open()
    expect(result).toMatchObject({ source: 'added', scene: 'Camera 1' })
    expect(launch).toHaveBeenCalledTimes(1)
    expect(calls('CreateInput')[0]).toMatchObject({
      sceneName: 'Camera 1',
      inputName: LIVE_CHROME_SOURCE,
      inputKind: 'window_capture',
      sceneItemEnabled: false,
      inputSettings: { method: METHOD_WGC, priority: PRIORITY_SAME_EXE, capture_audio: false },
    })
    expect(calls('SetSceneItemTransform')[0]).toMatchObject({
      sceneItemId: 7,
      sceneItemTransform: { boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsWidth: 1920, boundsHeight: 1080 },
    })
    expect(await result.pointing).toBe(YOUTUBE)
    expect(calls('SetInputSettings')).toEqual([{ inputName: LIVE_CHROME_SOURCE, inputSettings: { window: YOUTUBE } }])
  })

  it('OBS không thu tiếng máy tính (không có / đang tắt tiếng) → nguồn tự thu tiếng cửa sổ Chrome', async () => {
    const muted = setup({ desktop: { name: 'Desktop Audio', muted: true } })
    await muted.live.open()
    expect(muted.calls('CreateInput')[0]).toMatchObject({ inputSettings: { capture_audio: true } })
    const none = setup({ desktop: { name: null, muted: false } })
    await none.live.open()
    expect(none.calls('CreateInput')[0]).toMatchObject({ inputSettings: { capture_audio: true } })
  })

  it('cảnh đã có nguồn → existing, không thêm lần nữa', async () => {
    const { live, calls } = setup({ inputs: [LIVE_CHROME_SOURCE], inScene: true })
    expect(await live.open()).toMatchObject({ source: 'existing', scene: 'Camera 1' })
    expect(calls('CreateInput')).toHaveLength(0)
    expect(calls('CreateSceneItem')).toHaveLength(0)
  })

  it('nguồn có ở cảnh khác → thêm (ẩn) vào cảnh đang phát', async () => {
    const { live, calls } = setup({ inputs: [LIVE_CHROME_SOURCE], inScene: false })
    expect(await live.open()).toMatchObject({ source: 'added' })
    expect(calls('CreateSceneItem')[0]).toEqual({ sceneName: 'Camera 1', sourceName: LIVE_CHROME_SOURCE, sceneItemEnabled: false })
    expect(calls('SetSceneItemTransform')[0]).toMatchObject({ sceneItemId: 8 })
  })

  it('OBS từ chối → vẫn mở Chrome, báo no-obs', async () => {
    const { live, launch } = setup({ failOn: 'CreateInput' })
    expect(await live.open()).toMatchObject({ source: 'no-obs' })
    expect(launch).toHaveBeenCalledTimes(1)
  })

  it('không thấy cửa sổ mới, nguồn đã chụp 1 cửa sổ (bấm lần 2) → giữ nguyên', async () => {
    const { live, calls } = setup({ inputs: [LIVE_CHROME_SOURCE], inScene: true, currentWindow: YOUTUBE, windows: [[YOUTUBE]] })
    const result = await live.open()
    expect(await result.pointing).toBeNull()
    expect(calls('SetInputSettings')).toHaveLength(0)
  })

  it('không thấy cửa sổ mới, nguồn chưa có cửa sổ nào → lấy cửa sổ Chrome đang ở YouTube', async () => {
    const { live, calls } = setup({ windows: [[NORMAL, YOUTUBE]] })
    const result = await live.open()
    expect(await result.pointing).toBe(YOUTUBE)
    expect(calls('SetInputSettings')).toEqual([{ inputName: LIVE_CHROME_SOURCE, inputSettings: { window: YOUTUBE } }])
  })

  it('không có cửa sổ YouTube nào → không đổi gì', async () => {
    const { live, calls } = setup({ windows: [[NORMAL]] })
    expect(await (await live.open()).pointing).toBeNull()
    expect(calls('SetInputSettings')).toHaveLength(0)
  })
})
