import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_HDMI_SETTINGS, DEFAULT_LOCAL_STATE } from '../../../shared/protocol'
import { createHdmiService } from './hdmiService'
import type { HdmiPlan } from './obsHdmi'
import { createProjectorStore, storedProjectorsSchema } from './projectors/projectorStore'

const INPUTS = [
  { inputName: 'Video Capture Device 2', inputKind: 'dshow_input' },
  { inputName: 'Mic/Aux', inputKind: 'wasapi_input_capture' },
  { inputName: 'Lời bài hát (tự động)', inputKind: 'browser_source' },
  { inputName: '_HDMI nền dải lời (tự động)', inputKind: 'color_source_v3' },
]

function setup(scenes: string[] | null = ['Scene']) {
  const store = createProjectorStore()
  const request = vi.fn(async (type: string) => {
    if (type === 'GetInputList') return { inputs: INPUTS }
    if (type === 'GetVideoSettings') return { baseWidth: 1920, baseHeight: 1080 }
    throw new Error(type)
  })
  const plans: HdmiPlan[] = []
  const layers = { exists: vi.fn(async () => false), apply: vi.fn(async (plan: HdmiPlan) => void plans.push(plan)), remove: vi.fn(async () => {}) }
  const onRoute = vi.fn()
  const localPlan: HdmiPlan = { inputName: '_Màn hình máy chiếu (tự động)', picture: null, chroma: false }
  const local = { plan: () => localPlan, sync: vi.fn(), getState: () => DEFAULT_LOCAL_STATE, markDisconnected: vi.fn() }
  const hdmi = createHdmiService({ store, request, layers, local, getScenes: () => scenes, onRoute, onChange: vi.fn() })
  return { store, hdmi, layers, plans, onRoute, local }
}

describe('hdmiService', () => {
  it('file projectors.json cũ (trước 21/12) vẫn đọc được: mạng nội bộ + HDMI mặc định', () => {
    const parsed = storedProjectorsSchema.parse({ activeId: 'ppt:MAY-2', settings: {} })
    expect(parsed.source).toBe('network')
    expect(createProjectorStore({ initial: parsed }).hdmi()).toEqual(DEFAULT_HDMI_SETTINGS)
  })

  it('chưa từng dùng HDMI: không đụng vào cảnh OBS; danh sách nguồn chỉ có nguồn hình của người vận hành', async () => {
    const { hdmi, layers } = setup()
    await hdmi.refreshObs()
    expect(layers.apply).not.toHaveBeenCalled()
    expect(hdmi.getState().hdmi.inputs).toEqual([{ name: 'Video Capture Device 2', kind: 'dshow_input' }])
  })

  it('vào chương trình khi đang chọn Dây HDMI: tự thêm cảnh _HDMI vào OBS, kể cả chưa chọn nguồn', async () => {
    const { store, hdmi, layers } = setup()
    store.setSource('hdmi')
    await hdmi.refreshObs()
    expect(layers.apply).toHaveBeenCalledTimes(1)
    expect(layers.remove).not.toHaveBeenCalled()
  })

  it('chọn Máy này: dùng chung lớp hình đó với nguồn màn hình máy chiếu; OBS lỗi thì báo ở phần Máy này', async () => {
    const { hdmi, layers, plans, local } = setup()
    await hdmi.setSource('local')
    expect(local.sync).toHaveBeenCalledTimes(1)
    expect(plans[0].inputName).toBe('_Màn hình máy chiếu (tự động)')
    await hdmi.updateLocal({ mode: 'lyrics' })
    expect(hdmi.route()).toEqual({ source: 'local', hdmiMode: 'lyrics' })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    layers.apply.mockRejectedValueOnce(new Error('OBS lỗi'))
    await hdmi.refreshObs()
    expect(hdmi.getState().local.problem).toMatch(/trình chiếu trên máy này/)
    expect(hdmi.getState().hdmi.problem).toBeNull()
  })

  it('chuyển về Mạng nội bộ: gỡ cảnh _HDMI khỏi OBS, không dựng lại', async () => {
    const { hdmi, layers } = setup()
    await hdmi.setSource('hdmi')
    layers.exists.mockResolvedValue(true)
    layers.apply.mockClear()
    await hdmi.setSource('network')
    expect(layers.remove).toHaveBeenCalledTimes(1)
    expect(layers.apply).not.toHaveBeenCalled()
  })

  it('file ghi trước 24/12 còn cách lấy chữ đã bỏ (lọc chữ trắng, đọc chữ): bỏ qua, giữ các lựa chọn khác', () => {
    const hdmi = { inputName: 'USB Video', mode: 'lyrics', chroma: false, corner: 'top-left', size: 'large' }
    for (const lyricsMethod of ['luma', 'ocr', 'network']) {
      const parsed = storedProjectorsSchema.parse({ activeId: 'freeshow:1.2.3.4', settings: {}, source: 'hdmi', hdmi: { ...hdmi, lyricsMethod } })
      expect(parsed).toEqual({ activeId: 'freeshow:1.2.3.4', settings: {}, source: 'hdmi', hdmi, local: {} })
    }
  })

  it('chọn HDMI + Toàn màn hình: OBS hiện hình HDMI phủ kín; Lời tự động: hình HDMI ẩn hẳn (không lộ nền)', async () => {
    const { hdmi, plans } = setup()
    await hdmi.refreshObs()
    await hdmi.setSource('hdmi')
    await hdmi.update({ inputName: 'Video Capture Device 2', mode: 'full' })
    expect(plans.at(-1)).toMatchObject({ inputName: 'Video Capture Device 2', picture: { x: 0, y: 0, width: 1920, height: 1080 } })
    await hdmi.update({ mode: 'lyrics' })
    expect(plans.at(-1)).toMatchObject({ picture: null })
  })

  it('nguồn đã chọn không còn trong OBS: chỉ báo khi cần hình; Lời tự động lấy chữ qua mạng nên không báo', async () => {
    const { store, hdmi, onRoute } = setup()
    store.setSource('hdmi')
    store.updateHdmi({ inputName: 'USB Video', mode: 'window' })
    await hdmi.refreshObs()
    expect(hdmi.getState().hdmi.problem).toMatch(/Không thấy nguồn "USB Video"/)
    await hdmi.update({ mode: 'lyrics' })
    expect(hdmi.getState().hdmi.problem).toBeNull()
    expect(hdmi.route()).toEqual({ source: 'hdmi', hdmiMode: 'lyrics' })
    expect(onRoute).toHaveBeenCalled()
  })

  it('chọn nguồn không có trong OBS thì báo lỗi', async () => {
    const { hdmi } = setup()
    await hdmi.refreshObs()
    await expect(hdmi.update({ inputName: 'Không có' })).rejects.toThrow(/Không thấy nguồn/)
  })
})
