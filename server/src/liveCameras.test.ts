import { describe, expect, it, vi } from 'vitest'
import { parseEnv } from './env'
import { CAMERA_ON_AIR, createLiveCameras } from './liveCameras'
import { ServiceError } from './lib/serviceError'

// Không đọc/ghi data/cameras.json thật: `files.stored` = nội dung file lúc bật, `files.written` = các lần ghi.
const files = vi.hoisted(() => ({ stored: [] as unknown[], written: [] as unknown[] }))
vi.mock('./lib/jsonFile', () => ({
  readJsonFile: <T>(_file: string, _schema: unknown, fallback: T): T => (files.stored.length > 0 ? (files.stored as T) : fallback),
  writeJsonFile: (_file: string, data: unknown) => void files.written.push(data),
}))

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

function setup({ scene = null as string | null, mediamtxDown = false, visible = [] as string[], obsReady = false, online = [] as string[] } = {}) {
  const obsCalls: string[] = []
  const fetchCalls: string[] = []
  const request = async (type: string, data?: Record<string, unknown>) => {
    obsCalls.push(type)
    if (type === 'GetInputList') return { inputs: [] }
    if (type === 'GetVideoSettings') return { baseWidth: 1920, baseHeight: 1080 }
    if (type === 'CreateInput') obsCalls.push(`→ ${String(data?.sceneName)} ẩn=${String(data?.sceneItemEnabled === false)}`)
    return {}
  }
  const fetchFn = vi.fn(async (input: string | URL | Request) => {
    const url = String(input)
    fetchCalls.push(url)
    if (mediamtxDown) throw new Error('ECONNREFUSED')
    if (url.endsWith('/list')) return json({ items: [{ id: 'old', state: 'publish', path: 'cam1' }, { id: 'other', state: 'publish', path: 'cam2' }] })
    return json({})
  }) as unknown as typeof fetch
  const live = createLiveCameras({
    env: parseEnv({}),
    request,
    currentScene: () => scene,
    obsReady: () => obsReady,
    sourceVisible: (name) => visible.includes(name),
    onlinePaths: () => online,
    weakPaths: () => [],
    fetchFn,
  })
  return { live, obsCalls, fetchCalls }
}

describe('liveCameras.add', () => {
  it('OBS sẵn sàng: thêm nguồn điện thoại (ẩn) vào cảnh đang phát, chưa lên sóng', async () => {
    const { live, obsCalls } = setup({ scene: 'Cảnh chính', obsReady: true })
    const camera = await live.add()
    expect(obsCalls).toContain('→ Cảnh chính ẩn=true')
    expect(obsCalls).not.toContain('CreateScene')
    expect(camera).toMatchObject({ name: 'Điện thoại 1', onAir: false })
  })

  it('nguồn của nó đang hiện trong cảnh đang phát = đang lên sóng', async () => {
    const { live } = setup({ scene: 'Cảnh chính', visible: ['Điện thoại 1 (camera)'] })
    expect(await live.add()).toMatchObject({ onAir: true })
  })
})

describe('liveCameras.remove', () => {
  it('nguồn điện thoại đang hiện trên sóng: không cho xoá, không đụng OBS/MediaMTX', async () => {
    const { live, obsCalls, fetchCalls } = setup({ scene: 'Cảnh chính', visible: ['Điện thoại 1 (camera)'] })
    const camera = await live.add()
    const error = await live.remove(camera.id).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ServiceError)
    expect(error).toMatchObject({ code: 'conflict', message: CAMERA_ON_AIR })
    expect(live.views().map((v) => v.id)).toEqual(['dt1'])
    expect(obsCalls).not.toContain('RemoveInput')
    expect(fetchCalls).toEqual([])
  })

  it('cảnh riêng kiểu cũ "Điện thoại 1" đang phát: cũng không cho xoá', async () => {
    const { live } = setup({ scene: 'Điện thoại 1' })
    const camera = await live.add()
    await expect(live.remove(camera.id)).rejects.toMatchObject({ code: 'conflict' })
  })

  it('xoá: ngắt phiên hình cũ của path đó trong MediaMTX rồi xoá nguồn + cảnh kiểu cũ trong OBS', async () => {
    const { live, obsCalls, fetchCalls } = setup({ scene: 'Cảnh chính' })
    const camera = await live.add()
    await live.remove(camera.id)
    expect(live.views()).toEqual([])
    expect(fetchCalls).toEqual(['http://127.0.0.1:9997/v3/webrtcsessions/list', 'http://127.0.0.1:9997/v3/webrtcsessions/kick/old'])
    expect(obsCalls).toEqual(['RemoveInput', 'RemoveScene'])
  })

  it('MediaMTX tắt: vẫn xoá được', async () => {
    const { live, obsCalls } = setup({ mediamtxDown: true })
    const camera = await live.add()
    await live.remove(camera.id)
    expect(live.views()).toEqual([])
    expect(obsCalls).toEqual(['RemoveInput', 'RemoveScene'])
  })
})

describe('liveCameras.syncObs (sửa lỗi 22/12: OBS không nhận hình điện thoại)', () => {
  it('điện thoại vừa bắt đầu gửi hình: thêm nguồn của nó (ẩn) vào cảnh đang phát; đang gửi tiếp thì không làm lại', async () => {
    const online: string[] = []
    const { live, obsCalls } = setup({ scene: 'Cảnh chính', obsReady: true, online })
    await live.add()
    obsCalls.length = 0
    online.push('cam1')
    await live.syncObs()
    expect(obsCalls).toContain('→ Cảnh chính ẩn=true')
    obsCalls.length = 0
    await live.syncObs()
    expect(obsCalls).toEqual([])
  })

  it('OBS chưa sẵn sàng: không gọi OBS (OBS nối lại thì ensureObs thêm)', async () => {
    const { live, obsCalls } = setup({ scene: 'Cảnh chính', online: ['cam1'] })
    await live.add()
    await live.syncObs()
    expect(obsCalls).toEqual([])
  })
})

describe('liveCameras: mỗi buổi live bắt đầu sạch (Daniel chốt 22/12)', () => {
  it('tắt hệ thống: xoá hẳn mọi điện thoại', async () => {
    const { live } = setup({ scene: 'Cảnh chính' })
    await live.add()
    await live.add()
    expect(live.forgetAll()).toBe(2)
    expect(live.views()).toEqual([])
  })

  it('bật hệ thống: điện thoại của buổi trước bị xoá, file ghi lại rỗng', () => {
    files.stored = [{ id: 'dt1', name: 'Điện thoại 1', path: 'cam1', token: 'abcdef', createdAt: 1 }]
    files.written = []
    try {
      const { live } = setup()
      expect(live.views()).toEqual([])
      expect(files.written).toEqual([[]])
    } finally {
      files.stored = []
    }
  })
})

describe('liveCameras: giảm độ nét + xoay (24/12)', () => {
  it('giới hạn độ nét: hiện trong danh sách, báo thay đổi; điện thoại không có thì từ chối', async () => {
    const { live } = setup({ online: ['cam1'] })
    const changed = vi.fn()
    live.onControlChange(changed)
    await live.add()
    expect(live.limit('dt1', '1080')).toMatchObject({ id: 'dt1', maxQuality: '1080' })
    expect(live.limit('dt1', null)).toMatchObject({ maxQuality: null })
    expect(changed).toHaveBeenCalledTimes(2)
    expect(() => live.limit('dt5', '720')).toThrow(ServiceError)
  })

  it('xoay: chỉ nhận nguồn là điện thoại, góc theo đường camN; xoá điện thoại rồi thêm lại thì về 0', async () => {
    const { live } = setup()
    await live.add()
    expect(live.rotateSource('Video Capture Device', 90)).toBe(false)
    expect(live.rotateSource('Điện thoại 1 (camera)', 90)).toBe(true)
    expect(live.rotations()).toEqual({ cam1: 90 })
    expect(live.views()[0]).toMatchObject({ rotation: 90 })
    await live.remove('dt1')
    await live.add()
    expect(live.rotations()).toEqual({ cam1: 0 })
  })
})
