import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ObsSources } from '../../../../shared/protocol'
import type { MediaLibrary, StoredMedia } from './mediaLibrary'
import { createMediaObs } from './mediaObs'
import { POLL_MS } from './mediaPlays'
import { createMediaService } from './mediaService'

const VIDEO: StoredMedia = { id: 'mvideo1', name: 'Mở đầu.mp4', kind: 'video', loop: false, bytes: 1, seconds: 12, file: 'mvideo1.mp4', rotation: 0 }
const PHOTO: StoredMedia = { ...VIDEO, id: 'manh001', name: 'Thông báo.jpg', kind: 'image', seconds: null, file: 'manh001.jpg' }

function setup({ scene: firstScene = 'Scene' as string | null, items = [VIDEO, PHOTO], streaming = false, others = true } = {}) {
  const calls: Array<[string, Record<string, unknown>]> = []
  let inputs: string[] = []
  let scene = firstScene
  let width = 1280
  let media = { mediaState: 'OBS_MEDIA_STATE_PLAYING', mediaDuration: 12_000, mediaCursor: 2_000 }
  const request = vi.fn(async (type: string, data: Record<string, unknown> = {}): Promise<unknown> => {
    calls.push([type, data])
    if (type === 'GetInputList') return { inputs: inputs.map((inputName) => ({ inputName })) }
    if (type === 'GetVideoSettings') return { baseWidth: 1920, baseHeight: 1080 }
    if (type === 'GetMediaInputStatus') return media
    if (type === 'GetSceneItemTransform') return { sceneItemTransform: { sourceWidth: width } }
    if (type === 'GetSceneItemId') return { sceneItemId: 1 }
    if (type === 'CreateInput') inputs = [...inputs, String(data.inputName)]
    if (type === 'RemoveInput') inputs = inputs.filter((name) => name !== data.inputName)
    return { sceneItemId: 7 }
  })
  let list = items
  const library = {
    list: () => list,
    get: (id: string) => list.find((item) => item.id === id) as StoredMedia,
    pathOf: (item: StoredMedia) => `C:/media/${item.file}`,
    setLoop: (id: string, loop: boolean) => ({ ...(list.find((item) => item.id === id) as StoredMedia), loop }),
    remove: vi.fn((id: string) => void (list = list.filter((item) => item.id !== id))),
    add: vi.fn(async () => VIDEO),
  } as unknown as MediaLibrary
  let sources: ObsSources = { scene: 'Scene', items: [] }
  const onChange = vi.fn()
  const onRotated = vi.fn()
  const show = (name: string | null) => void (sources = { scene: 'Scene', items: list.map((item, i) => ({ id: i, name: item.name, kind: 'media', visible: item.name === name, rotation: 0, zoom: 100 })) })
  const putOnScreen = vi.fn(async (name: string) => show(name))
  const leave = vi.fn(async () => {
    if (others) show(null)
    return others
  })
  const service = createMediaService({
    light: { want: vi.fn(), fileOf: (file: string) => file, isLight: () => false, percent: () => null, forget: vi.fn() },
    library, obs: createMediaObs({ request, onRotated }), currentScene: () => scene, sources: () => sources, show: putOnScreen, leave, isStreaming: () => streaming, onChange,
  })
  return { service, calls, openObs: () => void (scene = 'Scene'), show, putOnScreen, leave, onChange, onRotated, library, of: (type: string) => calls.filter(([t]) => t === type).map(([, data]) => data), setWidth: (next: number) => void (width = next), play: (next: Partial<typeof media>) => void (media = { ...media, ...next }) }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => vi.useRealTimers())

describe('mediaService', () => {
  it('thêm video: vừa khung, thêm xong mới chiếu, hết thì đứng ở hình cuối, chiếu lại thì từ đầu', async () => {
    const { service, of } = setup()
    await expect(service.addAgain(VIDEO.id)).resolves.toMatchObject({ scene: 'Scene', item: { name: 'Mở đầu.mp4' } })
    expect(of('CreateInput')[0]).toMatchObject({
      sceneName: 'Scene', inputName: 'Mở đầu.mp4', inputKind: 'ffmpeg_source', sceneItemEnabled: false,
      inputSettings: { local_file: 'C:/media/mvideo1.mp4', looping: false, restart_on_activate: true, clear_on_media_end: false },
    })
    expect(of('SetSceneItemTransform')[0].sceneItemTransform).toMatchObject({ boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsWidth: 1920, boundsHeight: 1080 })
    expect(of('SetInputMute')).toEqual([{ inputName: 'Mở đầu.mp4', inputMuted: true }])
    await service.addAgain(VIDEO.id)
    expect(of('CreateInput')).toHaveLength(1)
  })

  it('video điện thoại quay dọc: tự dựng thẳng và nhớ vị trí gốc cho nút xoay', async () => {
    const { service, of, onRotated } = setup({ items: [{ ...VIDEO, rotation: 90 }] })
    await service.addAgain(VIDEO.id)
    expect(of('SetSceneItemTransform')[0].sceneItemTransform).toMatchObject({ rotation: 90, positionX: 960, positionY: 540, boundsWidth: 1080, boundsHeight: 1920 })
    expect(onRotated).toHaveBeenCalledWith('Scene', 'Mở đầu.mp4', expect.objectContaining({ rotation: 0, boundsWidth: 1920 }), 90)
  })


  it('chưa phát: thêm mới / thêm lại là chiếu luôn; file thứ 2 trở đi và lúc đang phát thì để ẩn, bấm Chiếu ngay mới lên (Daniel chốt 26/12)', async () => {
    const calm = setup()
    await expect(calm.service.upload(undefined as never, 'a.mp4', null)).resolves.toMatchObject({ scene: 'Scene', shown: true })
    await expect(calm.service.upload(undefined as never, 'b.mp4', null, false)).resolves.toMatchObject({ shown: false })
    await expect(calm.service.addAgain(PHOTO.id)).resolves.toMatchObject({ shown: true })
    expect(calm.putOnScreen.mock.calls).toEqual([[VIDEO.name], [PHOTO.name]])
    const live = setup({ streaming: true })
    await expect(live.service.addAgain(PHOTO.id)).resolves.toMatchObject({ scene: 'Scene', shown: false })
    expect(live.putOnScreen).not.toHaveBeenCalled()
    await live.service.showNow(PHOTO.id)
    expect(live.putOnScreen).toHaveBeenCalledWith(PHOTO.name)
  })

  it('OBS không chịu chiếu luôn: vẫn tính là đã thêm, đang ẩn', async () => {
    const { service, putOnScreen } = setup()
    putOnScreen.mockRejectedValueOnce(new Error('OBS bận'))
    await expect(service.addAgain(PHOTO.id)).resolves.toMatchObject({ scene: 'Scene', shown: false })
  })

  it('đang phát mà cảnh không còn nguồn nào khác: không cho gỡ, tránh đen TV; chưa phát thì gỡ được', async () => {
    const live = setup({ streaming: true, others: false })
    live.show(PHOTO.name)
    await expect(live.service.takeOut(PHOTO.id)).rejects.toThrow(/chỉ còn/)
    expect(live.of('RemoveInput')).toHaveLength(0)
    const calm = setup({ others: false })
    await calm.service.addAgain(PHOTO.id)
    await calm.service.takeOut(PHOTO.id)
    expect(calm.of('RemoveInput')).toHaveLength(1)
  })

  it('đang chiếu mà gỡ: chiếu lại nguồn trước rồi mới gỡ, file vẫn còn; xoá thì mất hẳn khỏi danh sách', async () => {
    const { service, leave, library, of } = setup()
    await service.addAgain(VIDEO.id)
    await service.takeOut(VIDEO.id)
    expect(leave).toHaveBeenCalledWith(VIDEO.name)
    expect(library.remove).not.toHaveBeenCalled()
    await service.remove(VIDEO.id)
    expect(library.remove).toHaveBeenCalledWith(VIDEO.id)
    expect(of('RemoveInput')).toHaveLength(1)
  })

  it('chỉ hỏi OBS khi video đang chiếu; báo còn bao lâu, và báo ngay khi hết', async () => {
    const { service, show, of, onChange, play } = setup()
    service.start()
    await vi.advanceTimersByTimeAsync(POLL_MS * 3)
    expect(of('GetMediaInputStatus')).toHaveLength(0)
    show(VIDEO.name)
    await vi.advanceTimersByTimeAsync(POLL_MS)
    expect(service.list()[0].play).toEqual({ state: 'playing', leftMs: 10_000, totalMs: 12_000 })
    expect(service.list()[1].play).toBeNull()
    onChange.mockClear()
    await vi.advanceTimersByTimeAsync(POLL_MS)
    expect(onChange).not.toHaveBeenCalled()
    play({ mediaState: 'OBS_MEDIA_STATE_ENDED' })
    await vi.advanceTimersByTimeAsync(POLL_MS)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(service.list()[0].play).toEqual({ state: 'ended', leftMs: 0, totalMs: 12_000 })
    service.stop()
  })

  it('trước khi chiếu: xoá hình cuối của lần trước rồi chờ hình đầu tiên; ảnh và nguồn khác thì khỏi chờ', async () => {
    const { service, of, setWidth } = setup()
    expect(await service.beforeShow('Camera')).toBeNull()
    expect(await service.beforeShow(PHOTO.name)).toBeNull()
    const preparing = service.beforeShow(VIDEO.name)
    await vi.advanceTimersByTimeAsync(60)
    setWidth(0) // OBS xoá xong hình cuối của lần trước
    await vi.advanceTimersByTimeAsync(40)
    const firstFrame = await preparing
    expect(of('TriggerMediaInputAction')[0]).toMatchObject({ mediaAction: 'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_STOP' })
    let done = false
    const waiting = firstFrame?.().then(() => void (done = true))
    await vi.advanceTimersByTimeAsync(100)
    expect(done).toBe(false)
    setWidth(1280)
    await vi.advanceTimersByTimeAsync(100)
    await waiting
    expect(done).toBe(true)
  })

  it('video vừa thêm chưa có hình cũ: không ra lệnh dừng (từng làm video đứng im); hiện rồi mà chưa có hình thì bảo chạy lại', async () => {
    const { service, of, setWidth } = setup()
    setWidth(0)
    const firstFrame = await service.beforeShow(VIDEO.name)
    expect(of('TriggerMediaInputAction')).toHaveLength(0)
    const waiting = firstFrame?.()
    await vi.advanceTimersByTimeAsync(500)
    expect(of('TriggerMediaInputAction')).toEqual([expect.objectContaining({ mediaAction: 'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART' })])
    setWidth(1280)
    await vi.advanceTimersByTimeAsync(200)
    await waiting
  })

  it('kéo thanh thời gian: tua tới đó, không sát cuối quá; đã hết thì chiếu lại rồi mới tua (OBS không tua được video đã hết)', async () => {
    const { service, show, of, play } = setup()
    await expect(service.seek(VIDEO.id, 5_000)).rejects.toThrow(/chưa chiếu/)
    show(VIDEO.name)
    await service.seek(VIDEO.id, 5_000)
    await service.seek(VIDEO.id, 12_000)
    expect(of('SetMediaInputCursor').map((data) => data.mediaCursor)).toEqual([5_000, 11_750])
    expect(of('TriggerMediaInputAction')).toHaveLength(0)
    play({ mediaState: 'OBS_MEDIA_STATE_ENDED' })
    await service.seek(VIDEO.id, 3_000)
    expect(of('TriggerMediaInputAction')[0]).toMatchObject({ mediaAction: 'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART' })
    expect(of('SetMediaInputCursor').at(-1)).toMatchObject({ mediaCursor: 3_000 })
  })

  it('tạm dừng / từ đầu chỉ khi đang chiếu', async () => {
    const { service, show, of } = setup()
    await expect(service.control(VIDEO.id, 'pause')).rejects.toThrow(/chưa chiếu/)
    show(VIDEO.name)
    await service.control(VIDEO.id, 'restart')
    expect(of('TriggerMediaInputAction')[0]).toMatchObject({ inputName: 'Mở đầu.mp4', mediaAction: 'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART' })
  })
})
