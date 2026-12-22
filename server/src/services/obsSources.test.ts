import { describe, expect, it, vi } from 'vitest'
import { createObsSources, listedSources, sourceKind } from './obsSources'

// Giống OBS trên máy Daniel (đọc 21/12): cảnh "Scene" có 4 nguồn, lớp trình chiếu trên cùng.
const SCENE_ITEMS = [
  { sceneItemId: 4, sceneItemIndex: 4, sourceName: 'Lời bài hát (tự động)', inputKind: 'browser_source', sceneItemEnabled: true },
  { sceneItemId: 11, sceneItemIndex: 3, sourceName: '_HDMI hình (tự động)', inputKind: null, sceneItemEnabled: true },
  { sceneItemId: 10, sceneItemIndex: 2, sourceName: 'Image Slide Show', inputKind: 'slideshow_v2', sceneItemEnabled: true },
  { sceneItemId: 9, sceneItemIndex: 1, sourceName: 'Window Capture', inputKind: 'window_capture', sceneItemEnabled: true },
  { sceneItemId: 5, sceneItemIndex: 0, sourceName: 'Video Capture Device', inputKind: 'dshow_input', sceneItemEnabled: true },
  { sceneItemId: 6, sceneItemIndex: 0, sourceName: 'Mic/Aux', inputKind: 'wasapi_input_capture', sceneItemEnabled: true },
]

function fakeObs() {
  let items = SCENE_ITEMS.map((item) => ({ ...item }))
  const request = vi.fn(async (type: string, data?: Record<string, unknown>) => {
    if (type === 'GetSceneItemList') return { sceneItems: items }
    if (type === 'SetSceneItemEnabled') {
      items = items.map((item) => (item.sceneItemId === data?.sceneItemId ? { ...item, sceneItemEnabled: Boolean(data?.sceneItemEnabled) } : item))
      return {}
    }
    throw new Error(`không mong đợi ${type}`)
  })
  return { request, enabledIds: () => items.filter((item) => item.sceneItemEnabled).map((item) => item.sceneItemId) }
}

describe('obsSources', () => {
  it('loại nguồn theo inputKind; cảnh lồng/nhóm là scene', () => {
    expect(sourceKind('dshow_input')).toBe('camera')
    expect(sourceKind('window_capture')).toBe('window')
    expect(sourceKind('monitor_capture')).toBe('screen')
    expect(sourceKind('slideshow_v2')).toBe('image')
    expect(sourceKind('ffmpeg_source')).toBe('media')
    expect(sourceKind('text_gdiplus_v3')).toBe('other')
    expect(sourceKind(null)).toBe('scene')
  })

  it('danh sách bỏ lớp tự động + nguồn chỉ có tiếng, trên → dưới như OBS', () => {
    expect(listedSources(SCENE_ITEMS).map((item) => item.name)).toEqual(['Image Slide Show', 'Window Capture', 'Video Capture Device'])
  })

  it('bấm 1 nguồn: hiện nó, ẩn các nguồn khác trong danh sách, lớp tự động giữ nguyên', async () => {
    const obs = fakeObs()
    const sources = createObsSources({ request: obs.request })
    await sources.refresh('Scene')
    const state = await sources.show(9)
    expect(obs.enabledIds().sort()).toEqual([11, 4, 6, 9].sort())
    expect(state.items.filter((item) => item.visible).map((item) => item.name)).toEqual(['Window Capture'])
  })

  it('gỡ nguồn đang chiếu → hiện lại đúng nguồn đã chiếu ngay trước nó', async () => {
    const obs = fakeObs()
    const sources = createObsSources({ request: obs.request })
    await sources.refresh('Scene')
    await sources.show(5)
    await sources.show(9)
    await sources.show(9) // bấm lại lần nữa không làm quên nguồn trước
    await sources.restoreBefore('Window Capture')
    expect(obs.enabledIds()).toContain(5)
    expect(obs.enabledIds()).not.toContain(10)
  })

  it('nguồn sắp gỡ không lên sóng → không đổi hình đang chiếu', async () => {
    const obs = fakeObs()
    const sources = createObsSources({ request: obs.request })
    await sources.refresh('Scene')
    await sources.show(9)
    await sources.show(5)
    const before = obs.enabledIds()
    await sources.restoreBefore('Window Capture')
    expect(obs.enabledIds()).toEqual(before)
  })

  it('OBS chưa nối / nguồn không có thì báo câu dễ hiểu', async () => {
    const obs = fakeObs()
    const sources = createObsSources({ request: obs.request })
    await expect(sources.show(9)).rejects.toThrow(/OBS chưa sẵn sàng/)
    await sources.refresh('Scene')
    await expect(sources.show(999)).rejects.toThrow(/Không thấy nguồn/)
  })
})
