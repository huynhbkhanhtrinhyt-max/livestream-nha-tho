import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFailureLimiter } from '../lib/failureLimiter'
import { createRemoteViewers } from '../services/remote/remoteViewers'
import type { RemoteResolution } from '../../../shared/protocol'
import { createRemotePublicApp } from './remotePublicApp'

const CODE = 'abc234'
const PASSWORD = '5678'
let server: Server
let base = ''
let dir = ''
const upstream = vi.fn(async (_url: unknown) => new Response('#EXTM3U', { headers: { 'content-type': 'application/vnd.apple.mpegurl' } }))
const viewers = () => room
let room: ReturnType<typeof createRemoteViewers>
let resolution: RemoteResolution = '480'
let online = true
const direct = { open: vi.fn(async (): Promise<{ id: string; answer: string } | null> => ({ id: 'phien-1', answer: 'v=0 tra loi' })), close: vi.fn() }
let approval = true

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  upstream.mockClear()
  direct.open.mockClear()
  direct.close.mockClear()
  online = true
  resolution = '480'
  approval = true
  dir = mkdtempSync(path.join(os.tmpdir(), 'xem-xa-'))
  writeFileSync(path.join(dir, 'index.html'), '<html>trang xem</html>')
  room = createRemoteViewers({ onChange: () => {}, needsApproval: () => approval })
  server = createServer(createRemotePublicApp({
    service: { isCode: (value) => value === CODE, viewers: room, getResolution: () => resolution },
    checkPassword: (password) => password === PASSWORD,
    isOnline: () => online,
    wrongPerIp: createFailureLimiter({ max: 5 }),
    wrongTotal: createFailureLimiter({ max: 15 }),
    joins: createFailureLimiter({ max: 20 }),
    direct,
    hlsBase: 'http://127.0.0.1:8888',
    webDistDir: dir,
    fetchFn: upstream as unknown as typeof fetch,
  }))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterEach(async () => {
  await new Promise((resolve) => server.close(resolve))
  rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

const post = (url: string, body: unknown, ip = '1.1.1.1') =>
  fetch(base + url, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify(body) })
const join = (body: Record<string, unknown>, ip?: string) => post(`/api/xem/${CODE}/join`, { name: 'Nam', device: 'iPhone', ...body }, ip)

describe('remotePublicApp', () => {
  it('KHÔNG có trang điều khiển, API điều khiển hay trang nào khác', async () => {
    for (const url of ['/', '/dieu-khien', '/api/status', '/api/control/session', '/loi-bai-hat', '/xem-camera/cam1', '/kiem-tra']) {
      expect((await fetch(base + url)).status, url).toBe(404)
    }
    for (const url of ['/api/control/login', '/api/obs/stream/stop', '/api/system/shutdown', '/api/remote-view/stop']) {
      expect((await post(url, { deviceName: 'x' })).status, url).toBe(404)
    }
    expect(await (await fetch(`${base}/xem/${CODE}`)).text()).toContain('trang xem')
  })

  it('đúng mật khẩu vào thẳng; không có mật khẩu thì chờ, chưa duyệt thì không lấy được hình', async () => {
    const inside = (await (await join({ password: PASSWORD })).json()) as { token: string; seat: string }
    expect(inside.seat).toBe('watching')
    const playlist = await fetch(`${base}/xem-hls/${inside.token}/index.m3u8?session=ab-12`)
    expect(playlist.status).toBe(200)
    expect(upstream).toHaveBeenCalledWith('http://127.0.0.1:8888/live-xa/index.m3u8?session=ab-12', expect.anything())
    const outside = (await (await join({})).json()) as { token: string; seat: string }
    expect(outside.seat).toBe('waiting')
    expect((await fetch(`${base}/xem-hls/${outside.token}/index.m3u8`)).status).toBe(403)
    viewers().admit(viewers().waiting()[0].id)
    expect(await (await post(`/api/xem/${CODE}/beat`, { token: outside.token })).json()).toEqual({ seat: 'watching', online: true, resolution: '480' })
    expect((await fetch(`${base}/xem-hls/${outside.token}/index.m3u8`)).status).toBe(200)
  })

  it('tắt duyệt (mặc định): không cần mật khẩu, bấm vào là lấy được hình ngay', async () => {
    approval = false
    const { token, seat } = (await (await join({})).json()) as { token: string; seat: string }
    expect(seat).toBe('watching')
    expect((await fetch(`${base}/xem-hls/${token}/index.m3u8`)).status).toBe(200)
  })

  it('nối thẳng: chỉ người đang được xem, chưa phát thì 404, không nối được thì 502 để dùng đường dự phòng', async () => {
    const offer = (token: string) => fetch(`${base}/xem-truc-tiep/${token}`, { method: 'POST', headers: { 'content-type': 'application/sdp' }, body: 'v=0 moi' })
    const waiting = (await (await join({})).json()) as { token: string }
    expect((await offer(waiting.token)).status).toBe(403)
    expect((await offer('bia')).status).toBe(403)
    expect(direct.open).not.toHaveBeenCalled()
    const { token } = (await (await join({ password: PASSWORD })).json()) as { token: string }
    const res = await offer(token)
    expect([res.status, await res.text(), res.headers.get('location')]).toEqual([201, 'v=0 tra loi', `/xem-truc-tiep/${token}/phien-1`])
    expect(direct.open).toHaveBeenCalledWith(token, '480', 'v=0 moi')
    await fetch(`${base}/xem-truc-tiep/${token}/phien-1`, { method: 'DELETE' })
    expect(direct.close).toHaveBeenCalledWith(token, 'phien-1')
    direct.open.mockResolvedValueOnce(null)
    expect((await offer(token)).status).toBe(502)
    online = false
    expect((await offer(token)).status).toBe(404)
  })

  it('dò mật khẩu: 5 lần sai thì chặn cả khi sau đó đúng; nhiều địa chỉ cùng dò cũng bị chặn', async () => {
    for (let i = 0; i < 5; i++) expect((await join({ password: `000${i}` })).status).toBe(401)
    expect((await join({ password: PASSWORD })).status).toBe(429)
    expect((await join({})).status).toBe(200)
    for (let i = 0; i < 10; i++) expect((await join({ password: '0000' }, `2.2.2.${i}`)).status).toBe(401)
    expect((await join({ password: PASSWORD }, '9.9.9.9')).status).toBe(429)
  })

  it('tự huỷ tham gia: biến khỏi danh sách chờ ngay, mã phiên cũ hết dùng', async () => {
    const { token } = (await (await join({})).json()) as { token: string }
    expect(viewers().waiting()).toHaveLength(1)
    expect((await post(`/api/xem/${CODE}/leave`, { token })).status).toBe(204)
    expect(viewers().waiting()).toEqual([])
    expect(await (await post(`/api/xem/${CODE}/beat`, { token })).json()).toMatchObject({ seat: 'removed' })
    expect((await post(`/api/xem/${CODE}/leave`, { token })).status).toBe(204)
  })

  it('người vận hành đổi độ nét: hình lấy từ đường khác, máy người xem được báo', async () => {
    const { token } = (await (await join({ password: PASSWORD })).json()) as { token: string }
    for (const [next, hlsPath] of [['720', 'live-xa-720'], ['1080', 'live-aac']] as const) {
      resolution = next
      expect(await (await post(`/api/xem/${CODE}/beat`, { token })).json()).toMatchObject({ resolution: next })
      await fetch(`${base}/xem-hls/${token}/index.m3u8`)
      expect(upstream).toHaveBeenLastCalledWith(`http://127.0.0.1:8888/${hlsPath}/index.m3u8`, expect.anything())
    }
  })

  it('mã link sai → 404; chỉ chuyển tiếp đúng file HLS', async () => {
    expect((await post('/api/xem/zzzzzz/join', { name: 'Nam' })).status).toBe(404)
    const { token } = (await (await join({ password: PASSWORD })).json()) as { token: string }
    for (const file of ['..%2f..%2fv3%2fpaths', 'index.html', 'a%3Fb.ts']) {
      expect((await fetch(`${base}/xem-hls/${token}/${file}`)).status, file).toBe(404)
    }
    expect(upstream).not.toHaveBeenCalled()
  })
})
