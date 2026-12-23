import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_HDMI_SETTINGS } from '../../../shared/protocol'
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
  const ocr = { start: vi.fn(), stop: vi.fn() }
  const onRoute = vi.fn()
  const hdmi = createHdmiService({ store, request, layers, ocr, getScenes: () => scenes, onRoute, onChange: vi.fn(), now: () => 5 })
  return { store, hdmi, layers, ocr, plans, onRoute }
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

  it('chuyển về Mạng nội bộ: gỡ cảnh _HDMI khỏi OBS, không dựng lại', async () => {
    const { hdmi, layers } = setup()
    await hdmi.setSource('hdmi')
    layers.exists.mockResolvedValue(true)
    layers.apply.mockClear()
    await hdmi.setSource('network')
    expect(layers.remove).toHaveBeenCalledTimes(1)
    expect(layers.apply).not.toHaveBeenCalled()
  })

  it('file cũ đang chọn "lọc chữ trắng" (đã bỏ 23/12): đổi sang đọc chữ, giữ các lựa chọn khác', () => {
    const hdmi = { inputName: 'USB Video', mode: 'lyrics', lyricsMethod: 'luma', chroma: false, corner: 'top-left', size: 'large' }
    const parsed = storedProjectorsSchema.parse({ activeId: 'freeshow:1.2.3.4', settings: {}, source: 'hdmi', hdmi })
    expect(parsed).toEqual({ activeId: 'freeshow:1.2.3.4', settings: {}, source: 'hdmi', hdmi: { ...hdmi, lyricsMethod: 'ocr' } })
  })

  it('chọn HDMI + Toàn màn hình: OBS hiện hình HDMI phủ kín; Lời tự động: hình HDMI ẩn hẳn (không lộ nền)', async () => {
    const { hdmi, plans } = setup()
    await hdmi.refreshObs()
    await hdmi.setSource('hdmi')
    await hdmi.update({ inputName: 'Video Capture Device 2', mode: 'full' })
    expect(plans.at(-1)).toMatchObject({ inputName: 'Video Capture Device 2', picture: { x: 0, y: 0, width: 1920, height: 1080 } })
    for (const lyricsMethod of ['network', 'ocr'] as const) {
      await hdmi.update({ mode: 'lyrics', lyricsMethod })
      expect(plans.at(-1)).toMatchObject({ picture: null })
    }
  })

  it('đọc chữ: bật OCR đúng nguồn; chữ đọc được thành 1 slide cho lớp Lời bài hát', async () => {
    const { hdmi, ocr, onRoute } = setup()
    await hdmi.refreshObs()
    await hdmi.setSource('hdmi')
    await hdmi.update({ inputName: 'Video Capture Device 2', mode: 'lyrics', lyricsMethod: 'ocr' })
    expect(ocr.start).toHaveBeenLastCalledWith('Video Capture Device 2')
    hdmi.receiveOcrText('Đêm thánh vô cùng')
    expect(hdmi.route()).toMatchObject({ source: 'hdmi', method: 'ocr', ocr: { slide: { text: 'Đêm thánh vô cùng', index: 1 } } })
    expect(onRoute).toHaveBeenCalled()
    await hdmi.setSource('network')
    expect(ocr.stop).toHaveBeenCalled()
    expect(hdmi.route().ocr).toBeNull()
  })

  it('chọn nguồn không có trong OBS thì báo lỗi', async () => {
    const { hdmi } = setup()
    await hdmi.refreshObs()
    await expect(hdmi.update({ inputName: 'Không có' })).rejects.toThrow(/Không thấy nguồn/)
  })
})
