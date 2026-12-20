import { describe, expect, it, vi } from 'vitest'
import { parseEnv } from './env'
import { CAMERA_ON_AIR, createLiveCameras } from './liveCameras'
import { ServiceError } from './lib/serviceError'

// Không đọc/ghi data/cameras.json thật.
vi.mock('./lib/jsonFile', () => ({
  readJsonFile: <T>(_file: string, _schema: unknown, fallback: T): T => fallback,
  writeJsonFile: () => undefined,
}))

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

function setup({ scene = null as string | null, mediamtxDown = false } = {}) {
  const obsCalls: string[] = []
  const fetchCalls: string[] = []
  const request = async (type: string) => {
    obsCalls.push(type)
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
    obsReady: () => false,
    onlinePaths: () => [],
    weakPaths: () => [],
    fetchFn,
  })
  return { live, obsCalls, fetchCalls }
}

describe('liveCameras.remove', () => {
  it('điện thoại đang lên sóng: không cho xoá, không đụng OBS/MediaMTX', async () => {
    const { live, obsCalls, fetchCalls } = setup({ scene: 'Điện thoại 1' })
    const camera = await live.add()
    const error = await live.remove(camera.id).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ServiceError)
    expect(error).toMatchObject({ code: 'conflict', message: CAMERA_ON_AIR })
    expect(live.views().map((v) => v.id)).toEqual(['dt1'])
    expect(obsCalls).not.toContain('RemoveScene')
    expect(fetchCalls).toEqual([])
  })

  it('xoá: ngắt phiên hình cũ của path đó trong MediaMTX rồi xoá cảnh OBS', async () => {
    const { live, obsCalls, fetchCalls } = setup({ scene: 'Cảnh chính' })
    const camera = await live.add()
    await live.remove(camera.id)
    expect(live.views()).toEqual([])
    expect(fetchCalls).toEqual(['http://127.0.0.1:9997/v3/webrtcsessions/list', 'http://127.0.0.1:9997/v3/webrtcsessions/kick/old'])
    expect(obsCalls).toEqual(['RemoveScene', 'RemoveInput'])
  })

  it('MediaMTX tắt: vẫn xoá được', async () => {
    const { live, obsCalls } = setup({ mediamtxDown: true })
    const camera = await live.add()
    await live.remove(camera.id)
    expect(live.views()).toEqual([])
    expect(obsCalls).toEqual(['RemoveScene', 'RemoveInput'])
  })
})
