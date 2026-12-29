import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ObsSources } from '../../../shared/protocol'
import { createUsbCameras } from './usbCameras'
import { bestResolution } from './usbDevices'

interface Input {
  kind: string
  settings: Record<string, unknown>
}
const WEBCAM = 'USB Camera:\\\\?\\usb#1'
const CARD = 'Card thu:\\\\?\\usb#2'

/** OBS giả: nguồn camera có nút `activate` đổi qua lại, bật thì có hình (trừ `dead`). */
function setup({ scene = 'Scene' as string | null, streaming = false, others = true, dead = [] as string[], devices = [WEBCAM, CARD] } = {}) {
  const inputs = new Map<string, Input>([['Video Capture Device', { kind: 'dshow_input', settings: { video_device_id: WEBCAM } }]])
  const calls: Array<[string, Record<string, unknown>]> = []
  const visible = new Set(['Video Capture Device'])
  const ids: string[] = ['Video Capture Device']
  const used = new Set<string>()
  let time = 0
  const off = (name: string) => inputs.get(name)?.settings.active === false
  const request = vi.fn(async (type: string, data: Record<string, unknown> = {}): Promise<unknown> => {
    calls.push([type, data])
    const name = String(data.inputName ?? data.sourceName ?? '')
    const input = inputs.get(name)
    switch (type) {
      case 'GetInputList':
        return { inputs: [...inputs].map(([inputName, { kind }]) => ({ inputName, inputKind: kind })) }
      case 'GetInputSettings':
        return { inputKind: input?.kind, inputSettings: input?.settings }
      case 'GetInputPropertiesListPropertyItems':
        return { propertyItems: (data.propertyName === 'resolution' ? ['3840x2160', '1920x1080', '640x480'] : devices).map((value) => ({ itemName: value.split(':')[0], itemEnabled: true, itemValue: value })) }
      case 'CreateInput':
        if (used.has(name)) throw new Error('A source already exists by that input name.')
        used.add(name) // như OBS: vừa gỡ xong vẫn còn giữ tên
        inputs.set(name, { kind: String(data.inputKind), settings: { ...(data.inputSettings as object) } })
        ids.push(name)
        return { sceneItemId: ids.indexOf(name) }
      case 'RemoveInput':
        inputs.delete(name)
        return {}
      case 'SetInputSettings':
        Object.assign(input?.settings ?? {}, data.inputSettings)
        return {}
      case 'PressInputPropertiesButton':
        if (input) input.settings.active = off(name)
        return {}
      case 'GetSceneItemId':
        return { sceneItemId: ids.indexOf(name) }
      case 'GetSceneItemTransform': {
        const source = ids[Number(data.sceneItemId)]
        return { sceneItemTransform: { sourceWidth: off(source) || dead.includes(source) ? 0 : 1280 } }
      }
      case 'GetVideoSettings':
        return { baseWidth: 1920, baseHeight: 1080 }
    }
    return {}
  })
  const sources = (): ObsSources => ({
    scene,
    items: ids.flatMap((name, id) => {
      const settings = inputs.get(name)?.settings
      return settings && !name.startsWith('_') ? [{ id, name, kind: 'camera' as const, visible: visible.has(name), rotation: 0, zoom: 100, usb: { off: off(name), added: settings.live_nha_tho === true } }] : []
    }),
  })
  const show = vi.fn(async () => {})
  const leave = vi.fn(async () => others)
  const cameras = createUsbCameras({ request, currentScene: () => scene, sources, show, leave, refresh: vi.fn(async () => {}), isStreaming: () => streaming, sleep: async () => {}, now: () => ++time })
  return { cameras, inputs, show, leave, calls, of: (type: string) => calls.filter(([t]) => t === type).map(([, data]) => data) }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('camera cắm vào máy', () => {
  it('danh sách: camera nào đã có trong cảnh; nguồn tạm để hỏi không bật camera nào và được gỡ ngay', async () => {
    const { cameras, inputs, of } = setup()
    await cameras.devices()
    await expect(cameras.devices()).resolves.toEqual([
      { id: WEBCAM, name: 'USB Camera', usedBy: 'Video Capture Device' },
      { id: CARD, name: 'Card thu', usedBy: null },
    ])
    expect(of('CreateInput')[0]).toMatchObject({ inputSettings: { active: false }, sceneItemEnabled: false })
    expect([...inputs.keys()]).toEqual(['Video Capture Device'])
  })

  it('thêm: đang ẩn, tắt tiếng, 1080p, vừa khung, có hình rồi mới chiếu', async () => {
    const { cameras, inputs, show, of } = setup()
    await expect(cameras.add(CARD)).resolves.toEqual({ name: 'Card thu', scene: 'Scene', shown: true })
    expect(inputs.get('Card thu')?.settings).toMatchObject({ video_device_id: CARD, resolution: '1920x1080', active: true, live_nha_tho: true })
    expect(of('SetInputMute')).toEqual([{ inputName: 'Card thu', inputMuted: true }])
    expect(of('SetSceneItemTransform')[0].sceneItemTransform).toMatchObject({ boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsWidth: 1920 })
    expect(show).toHaveBeenCalledWith('Card thu')
  })

  it('đang phát thì để ẩn; camera đã có trong cảnh thì không thêm lần nữa', async () => {
    const { cameras, show } = setup({ streaming: true })
    await expect(cameras.add(CARD)).resolves.toMatchObject({ shown: false })
    expect(show).not.toHaveBeenCalled()
    await expect(cameras.add(WEBCAM)).rejects.toThrow(/đã có trong cảnh/)
  })

  it('không lên hình được (phần mềm khác đang giữ): gỡ nguồn vừa thêm và nói cách chỉnh', async () => {
    const { cameras, inputs } = setup({ dead: ['Card thu'] })
    await expect(cameras.add(CARD)).rejects.toThrow(/Zoom, Zalo/)
    expect(inputs.has('Card thu')).toBe(false)
  })

  it('tắt lúc đang chiếu: về nguồn trước, ẩn camera; bật lại thì chờ có hình. Bấm 2 lần không lật ngược', async () => {
    const { cameras, inputs, leave, of } = setup()
    await cameras.power(0, false)
    expect(leave).toHaveBeenCalledWith('Video Capture Device')
    expect(of('SetSceneItemEnabled')).toEqual([{ sceneName: 'Scene', sceneItemId: 0, sceneItemEnabled: false }])
    expect(inputs.get('Video Capture Device')?.settings.active).toBe(false)
    await cameras.power(0, false)
    expect(inputs.get('Video Capture Device')?.settings.active).toBe(false)
    await cameras.power(0, true)
    expect(inputs.get('Video Capture Device')?.settings.active).toBe(true)
  })

  it('đang phát mà chỉ còn camera này: không cho tắt, TV không bị đen', async () => {
    const { cameras, of } = setup({ streaming: true, others: false })
    await expect(cameras.power(0, false)).rejects.toThrow(/Chiếu nguồn khác trước/)
    expect(of('PressInputPropertiesButton')).toHaveLength(0)
  })

  it('chỉ gỡ được camera do phần mềm thêm', async () => {
    const { cameras, inputs } = setup()
    await cameras.add(CARD)
    await expect(cameras.remove(0)).rejects.toThrow(/thêm tay trong OBS/)
    const added = [...inputs.keys()].indexOf('Card thu')
    expect(added).toBe(1)
    await cameras.remove(2) // 0: camera có sẵn, 1: nguồn tạm lúc tìm, 2: Card thu
    expect([...inputs.keys()]).toEqual(['Video Capture Device'])
  })

  it('bấm chiếu camera đang tắt: tự bật, trả hàm chờ có hình', async () => {
    const { cameras, inputs } = setup()
    await expect(cameras.beforeShow('Video Capture Device')).resolves.toBeNull()
    await cameras.power(0, false)
    const wait = await cameras.beforeShow('Video Capture Device')
    expect(inputs.get('Video Capture Device')?.settings.active).toBe(true)
    await expect(wait?.()).resolves.toBeUndefined()
  })

  it('chưa mở OBS thì nói mở OBS; độ nét chọn cỡ lớn nhất không quá 1080p', async () => {
    await expect(setup({ scene: null }).cameras.devices()).rejects.toThrow(/Mở OBS/)
    expect(bestResolution(['3840x2160', '1280x720', '1920x1080', '640x480'])).toBe('1920x1080')
    expect(bestResolution([])).toBeUndefined()
  })
})
