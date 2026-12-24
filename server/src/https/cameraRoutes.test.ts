import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app'
import { createCameraControl } from '../services/cameraControl'
import { createCameraService } from '../services/cameraService'
import { CAMERA_NOT_FOUND, CAMERA_TOO_MANY, CAMERA_WRONG_PER_MINUTE, createCameraApiRouter, createCameraWhipRouter, rewriteLocation } from './cameraRoutes'

const servers: { close: () => void }[] = []
afterEach(() => servers.splice(0).forEach((s) => s.close()))

function setup(upstream: (url: string, init: RequestInit) => Response) {
  const cameras = createCameraService({ initial: [], save: () => {}, randomToken: () => 'a'.repeat(24) })
  const camera = cameras.create()
  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => upstream(String(url), init ?? {}))
  const control = createCameraControl({ onChange: () => {} })
  const deps = { cameras, control, isOnAir: (id: string) => id === 'dt1', mediamtxWebrtcUrl: 'http://mtx:8889', fetch: fetchMock as typeof fetch }
  const app = createApp({
    apiRoutes: [createCameraApiRouter(deps)],
    rootRoutes: [createCameraWhipRouter(deps)],
    webDistDir: 'khong-co',
  })
  const server = app.listen(0)
  servers.push(server)
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return { url, camera, cameras, control, fetchMock }
}

describe('rewriteLocation', () => {
  it('lấy mã phiên cuối đường dẫn', () => {
    expect(rewriteLocation('/cam1/whip/1234-abcd', 'tok')).toBe('/whip/tok/1234-abcd')
    expect(rewriteLocation('whip/abc', 'tok')).toBe('/whip/tok/abc')
  })
})

describe('cameraRoutes', () => {
  it('GET /api/camera/:token trả tên + trạng thái, token sai thì 404', async () => {
    const { url, camera } = setup(() => new Response(''))
    const ok = await fetch(`${url}/api/camera/${camera.token}`)
    expect(await ok.json()).toEqual({ id: 'dt1', name: 'Điện thoại 1', onAir: true, publishing: false, maxQuality: null })
    const bad = await fetch(`${url}/api/camera/sai`)
    expect(bad.status).toBe(404)
    expect(await bad.json()).toEqual({ error: CAMERA_NOT_FOUND })
  })

  it('người vận hành giới hạn độ nét → điện thoại hỏi là biết', async () => {
    const { url, camera, control } = setup(() => new Response(''))
    control.limit('dt1', '1080')
    expect(await (await fetch(`${url}/api/camera/${camera.token}`)).json()).toMatchObject({ maxQuality: '1080' })
  })

  it('POST status: điện thoại báo đang gửi mức nào; sai dữ liệu 400, sai mã 404', async () => {
    const { url, camera, control } = setup(() => new Response(''))
    const post = (token: string, body: unknown) =>
      fetch(`${url}/api/camera/${token}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const mode = { width: 3840, height: 2160, rate: 30 }
    expect((await post(camera.token, { mode, qualities: ['720', '1080', '2160'] })).status).toBe(204)
    expect(control.view('dt1', true)).toMatchObject({ mode, qualities: ['720', '1080', '2160'] })
    expect((await post(camera.token, { mode: { width: 0, height: 2160, rate: 30 }, qualities: [] })).status).toBe(400)
    expect((await post(camera.token, { mode, qualities: ['8K'] })).status).toBe(400)
    expect((await post('sai', { mode, qualities: [] })).status).toBe(404)
    expect(control.view('dt1', true).mode).toEqual(mode)
  })

  it('mở sai mã quá nhiều lần thì tạm chặn (429), kể cả mã đúng', async () => {
    const { url, camera } = setup(() => new Response(''))
    for (let i = 0; i < CAMERA_WRONG_PER_MINUTE; i++) expect((await fetch(`${url}/api/camera/sai${i}`)).status).toBe(404)
    const blocked = await fetch(`${url}/api/camera/${camera.token}`)
    expect(blocked.status).toBe(429)
    expect(await blocked.json()).toEqual({ error: CAMERA_TOO_MANY })
  })

  it('POST /whip chuyển SDP tới MediaMTX, viết lại Location, đánh dấu đang gửi', async () => {
    const { url, camera, cameras, fetchMock } = setup(
      () => new Response('answer-sdp', { status: 201, headers: { 'Content-Type': 'application/sdp', Location: '/cam1/whip/sess-1' } }),
    )
    const res = await fetch(`${url}/whip/${camera.token}`, { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: 'offer-sdp' })
    expect(res.status).toBe(201)
    expect(await res.text()).toBe('answer-sdp')
    expect(res.headers.get('location')).toBe(`/whip/${camera.token}/sess-1`)
    expect(fetchMock.mock.calls[0][0]).toBe('http://mtx:8889/cam1/whip')
    expect(fetchMock.mock.calls[0][1]?.body).toBe('offer-sdp')
    expect(cameras.isPublishing('dt1')).toBe(true)
  })

  it('DELETE /whip/:token/:session chuyển tiếp và hết đang gửi', async () => {
    const { url, camera, cameras, fetchMock } = setup(() => new Response(null, { status: 200 }))
    cameras.setPublishing('dt1', true)
    const res = await fetch(`${url}/whip/${camera.token}/sess-1`, { method: 'DELETE' })
    expect(res.status).toBe(200)
    expect(fetchMock.mock.calls[0][0]).toBe('http://mtx:8889/cam1/whip/sess-1')
    expect(cameras.isPublishing('dt1')).toBe(false)
  })

  it('PATCH chuyển ICE; token sai thì 404, không gọi MediaMTX', async () => {
    const { url, camera, fetchMock } = setup(() => new Response(null, { status: 204 }))
    const patch = await fetch(`${url}/whip/${camera.token}/sess-1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/trickle-ice-sdpfrag' },
      body: 'a=candidate',
    })
    expect(patch.status).toBe(204)
    const before = fetchMock.mock.calls.length
    const bad = await fetch(`${url}/whip/sai`, { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: 'x' })
    expect(bad.status).toBe(404)
    expect(fetchMock.mock.calls.length).toBe(before)
  })

  it('MediaMTX chưa chạy thì 502 có lời nhắn', async () => {
    const { url, camera, cameras } = setup(() => {
      throw new Error('ECONNREFUSED')
    })
    const res = await fetch(`${url}/whip/${camera.token}`, { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: 'x' })
    expect(res.status).toBe(502)
    expect(cameras.isPublishing('dt1')).toBe(false)
  })
})
