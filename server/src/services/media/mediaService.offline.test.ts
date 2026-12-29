// Chưa mở OBS (Daniel chốt 29/12): thêm ảnh / video, tua, tạm dừng, bật tiếng như thường; OBS mở xong thì vào cảnh, giữ nguyên chỗ và tiếng.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MediaLibrary, StoredMedia } from './mediaLibrary'
import { createMediaObs } from './mediaObs'
import { createMediaService } from './mediaService'

const VIDEO: StoredMedia = { id: 'mvideo1', name: 'Mở đầu.mp4', kind: 'video', loop: false, bytes: 1, seconds: 12, file: 'mvideo1.mp4', rotation: 0 }
const PHOTO: StoredMedia = { ...VIDEO, id: 'manh001', name: 'Thông báo.jpg', kind: 'image', seconds: null, file: 'manh001.jpg' }

function setup() {
  const calls: Array<[string, Record<string, unknown>]> = []
  let scene: string | null = null
  let clock = 0
  let visible: string | null = null
  const request = async (type: string, data: Record<string, unknown> = {}): Promise<unknown> => {
    if (!scene) throw new Error('OBS chưa mở')
    calls.push([type, data])
    if (type === 'GetInputList') return { inputs: [] }
    if (type === 'GetVideoSettings') return { baseWidth: 1920, baseHeight: 1080 }
    if (type === 'GetMediaInputStatus') return { mediaState: 'OBS_MEDIA_STATE_PLAYING', mediaDuration: 12_000, mediaCursor: 0 }
    return { sceneItemId: 7 }
  }
  const list = [VIDEO, PHOTO]
  const find = (id: string) => list.find((item) => item.id === id) as StoredMedia
  const library = { list: () => list, get: find, pathOf: ({ file }: StoredMedia) => `C:/media/${file}`, remove: vi.fn(), setLoop: (id: string, loop: boolean) => ({ ...find(id), loop }) } as unknown as MediaLibrary
  const show = vi.fn(async (name: string) => void (visible = name))
  const service = createMediaService({
    library,
    obs: createMediaObs({ request, onRotated: () => {} }),
    currentScene: () => scene,
    sources: () => ({ scene, items: visible ? [{ id: 1, name: visible, kind: 'media', visible: true, rotation: 0, zoom: 100 }] : [] }),
    show,
    leave: async () => true,
    isStreaming: () => false,
    onChange: () => {},
    now: () => clock,
    sleep: async () => {},
  })
  const play = (id: string) => service.list().find((item) => item.id === id)?.play
  return { service, show, play, of: (type: string) => calls.filter(([t]) => t === type).map(([, data]) => data), tick: (ms: number) => void (clock += ms), openObs: () => void (scene = 'Camera 1') }
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('mediaService lúc chưa mở OBS', () => {
  it('thêm là để sẵn và hiện luôn; thanh thời gian chạy, tạm dừng, tua, hết thì đứng ở cuối', async () => {
    const { service, play, tick } = setup()
    await expect(service.addAgain(PHOTO.id)).resolves.toMatchObject({ scene: null, prepared: true })
    await service.addAgain(VIDEO.id)
    expect(service.stage()).toEqual({ prepared: [VIDEO.id, PHOTO.id], chosen: VIDEO.id })
    tick(2_000)
    expect(play(VIDEO.id)).toEqual({ state: 'playing', leftMs: 10_000, totalMs: 12_000 })
    await service.control(VIDEO.id, 'pause')
    tick(5_000)
    expect(play(VIDEO.id)).toMatchObject({ state: 'paused', leftMs: 10_000 })
    await service.seek(VIDEO.id, 9_000)
    await service.control(VIDEO.id, 'play')
    tick(1_000)
    expect(play(VIDEO.id)).toMatchObject({ state: 'playing', leftMs: 2_000 })
    tick(5_000)
    expect(play(VIDEO.id)).toMatchObject({ state: 'ended', leftMs: 0 })
    await service.seek(VIDEO.id, 3_000)
    expect(play(VIDEO.id)).toMatchObject({ state: 'playing', leftMs: 9_000 })
    await expect(service.control(PHOTO.id, 'pause')).rejects.toThrow(/chưa chiếu/)
  })

  it('OBS mở xong: vào cảnh theo thứ tự đã thêm, đúng tiếng đã chỉnh, video chạy tiếp đúng chỗ, chỉ làm 1 lần', async () => {
    const { service, show, of, tick, openObs } = setup()
    await service.addAgain(PHOTO.id)
    await service.addAgain(VIDEO.id)
    expect(service.sounds()).toEqual([{ name: VIDEO.name, volumeDb: 0, muted: true }])
    service.setSound(VIDEO.name, { muted: false })
    service.setSound(VIDEO.name, { volumeDb: -6 })
    tick(4_000)
    openObs()
    await service.placePrepared()
    expect(of('CreateInput').map((data) => data.inputName)).toEqual([PHOTO.name, VIDEO.name])
    expect(of('SetInputVolume')).toEqual([{ inputName: VIDEO.name, inputVolumeDb: -6 }])
    expect(of('SetInputMute').at(-1)).toEqual({ inputName: VIDEO.name, inputMuted: false })
    expect(show.mock.calls).toEqual([[VIDEO.name]])
    expect(of('SetMediaInputCursor')).toEqual([{ inputName: VIDEO.name, mediaCursor: 4_000 }])
    expect(service.stage()).toEqual({ prepared: [], chosen: VIDEO.id })
    await service.placePrepared()
    expect(of('CreateInput')).toHaveLength(2)
  })

  it('gỡ file đang hiện thì chuyển sang file còn lại; máy chiếu lấy đúng file đang chọn', async () => {
    const { service } = setup()
    expect(service.idle()).toBeNull()
    await service.addAgain(PHOTO.id)
    await service.addAgain(VIDEO.id)
    expect(service.idle()).toMatchObject({ kind: 'video', loop: false })
    await service.takeOut(VIDEO.id)
    expect(service.stage()).toEqual({ prepared: [PHOTO.id], chosen: PHOTO.id })
    expect(service.idle()).toMatchObject({ kind: 'image', play: null })
  })

  it('link file: đúng mã mới mở được', () => {
    const { service } = setup()
    const url = new URL(service.list()[0].url ?? '', 'http://localhost')
    expect(url.pathname).toBe(`/api/media-file/${VIDEO.id}`)
    expect(service.fileOf(VIDEO.id, url.searchParams.get('key') ?? '')).toBe('C:/media/mvideo1.mp4')
    expect(service.fileOf(VIDEO.id, 'sai')).toBeNull()
    expect(service.fileOf('khongco', url.searchParams.get('key') ?? '')).toBeNull()
  })
})
