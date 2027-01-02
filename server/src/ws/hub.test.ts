import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import { DEFAULT_HDMI_STATE, DEFAULT_LOCAL_STATE, DEFAULT_STANDBY_LOOK, EMPTY_MEDIA_STAGE, CAMERA_WINDOW_OFF, EMPTY_OBS_SOURCES, REMOTE_VIEW_OFF, serverToControlSchema, serverToViewerSchema, type DeviceInfo } from '../../../shared/protocol'
import { createDashboardService } from '../services/dashboardService'
import { createPresenceService, type PresenceService } from '../services/presenceService'
import { createHub, WS_CLOSE_INVALID_TOKEN, type Hub } from './hub'

const device: DeviceInfo = { kind: 'mobile', label: 'Điện thoại', webrtc: true, hlsNative: true, mse: true, ua: 'x', screen: '390x844' }

async function waitFor(check: () => boolean, timeoutMs = 2000) {
  const start = Date.now()
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('Hết giờ chờ')
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

const stopped = { configured: false, state: 'stopped' as const, since: null, lastError: null }

let server: Server
let hub: Hub
let presence: PresenceService
let port: number

function connect(query: string) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?${query}`)
  const messages: unknown[] = []
  ws.on('message', (raw) => messages.push(JSON.parse(raw.toString())))
  const opened = new Promise<void>((resolve) => ws.once('open', () => resolve()))
  const closed = new Promise<number>((resolve) => ws.once('close', (code) => resolve(code)))
  return { ws, messages, opened, closed }
}

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  presence = createPresenceService()
  const mediamtx = { getState: () => ({ mediamtxUp: true, online: false, aacReady: false, bitrateKbps: 0, readers: 0, onlinePaths: [], weakPaths: [] }) }
  const dashboard = createDashboardService({
    lanUrl: 'http://192.168.1.10',
    mediamtx,
    presence,
    getObs: () => ({ status: 'off', problem: null, streaming: false, startedAt: null, scenes: [], currentScene: null, autoStart: false, installed: true, hung: false }),
    getTicker: () => null,
    getInternet: () => 'unknown',
    getRestream: () => ({ facebook: stopped, youtube: stopped }),
    getTickerPresets: () => [],
    getStandby: () => ({ look: DEFAULT_STANDBY_LOOK, image: null, video: null, logo: null, job: { state: 'idle' as const, percent: 0, error: null } }),
    getControllers: () => [],
    getLyrics: () => ({ activeId: null, projectors: [], display: null, inObs: null, scanning: false, source: 'network', hdmi: DEFAULT_HDMI_STATE, local: DEFAULT_LOCAL_STATE }),
    getStudio: () => ({ audio: [], transition: null, cameras: [] }),
    getSources: () => EMPTY_OBS_SOURCES,
    getCameraWindow: () => CAMERA_WINDOW_OFF,
    getMedia: () => [],
    getMediaStage: () => EMPTY_MEDIA_STAGE,
    getAutoOpenObs: () => true,
    getLyricsDelay: () => null,
    getLag: () => null,
    getRemoteView: () => REMOTE_VIEW_OFF,
    getVotes: () => ({ current: null, elections: [], canUndo: false, canRedo: false, showing: false }),
    getPower: () => ({ level: 'ok' as const, cpu: 0, ramUsedGb: 0, ramGb: 0 }),
  })
  server = createServer()
  hub = createHub(server, {
    presence,
    getViewerState: () => ({ streamOnline: false, standbyText: 'Sắp bắt đầu', ticker: null }),
    buildDashboard: dashboard.build,
    verifyControlToken: (token) => token === 'token-dung',
    getOverlayDisplay: () => ({ kind: 'lyrics', lines: ['Gần bên Chúa càng hơn,', 'nguyện theo Chúa không rời.'] }),
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  port = (server.address() as AddressInfo).port
})

afterEach(async () => {
  hub.close()
  await new Promise((resolve) => server.close(resolve))
  vi.restoreAllMocks()
})

describe('hub (WebSocket /ws)', () => {
  it('máy xem nhận "state" ngay khi kết nối', async () => {
    const viewer = connect('role=viewer')
    await waitFor(() => viewer.messages.length > 0)
    const first = serverToViewerSchema.parse(viewer.messages[0])
    expect(first).toEqual({ type: 'state', streamOnline: false, standbyText: 'Sắp bắt đầu', ticker: null })
    viewer.ws.close()
  })

  it('chào → có trong danh sách; báo trạng thái → cập nhật; đóng → biến mất', async () => {
    const viewer = connect('role=viewer')
    await viewer.opened
    viewer.ws.send(JSON.stringify({ type: 'viewer:hello', tvId: 'tang-2', tvName: 'Tầng 2', device }))
    await waitFor(() => presence.list().length === 1)
    viewer.ws.send(JSON.stringify({ type: 'viewer:status', playback: 'webrtc', state: 'playing' }))
    await waitFor(() => presence.list()[0]?.state === 'playing')
    viewer.ws.close()
    await waitFor(() => presence.list().length === 0)
  })

  it('tin nhắn hỏng hoặc sai định dạng bị bỏ qua, kết nối vẫn sống', async () => {
    const viewer = connect('role=viewer')
    await viewer.opened
    viewer.ws.send('khong-phai-json')
    viewer.ws.send(JSON.stringify({ type: 'viewer:hello', tvId: 'CHU HOA', tvName: 'x', device }))
    viewer.ws.send(JSON.stringify({ type: 'viewer:hello', tvId: 'tang-3', tvName: 'Tầng 3', device }))
    await waitFor(() => presence.list().length === 1)
    expect(presence.list()[0].tvName).toBe('Tầng 3')
    expect(viewer.ws.readyState).toBe(WebSocket.OPEN)
    viewer.ws.close()
  })

  it('broadcastViewers gửi tới mọi máy xem', async () => {
    const a = connect('role=viewer')
    const b = connect('role=viewer')
    await Promise.all([a.opened, b.opened])
    hub.broadcastViewers({ type: 'stream:status', online: true })
    await waitFor(() => a.messages.length === 2 && b.messages.length === 2)
    expect(a.messages[1]).toEqual({ type: 'stream:status', online: true })
    a.ws.close()
    b.ws.close()
  })

  it('sendViewer: chỉ đúng máy đó nhận lệnh về hiện tại; máy đã rời thì trả false (25/12)', async () => {
    const [a, b] = [connect('role=viewer'), connect('role=viewer')]
    await Promise.all([a.opened, b.opened])
    a.ws.send(JSON.stringify({ type: 'viewer:hello', tvId: 'tang-2', tvName: 'Tầng 2', device }))
    await waitFor(() => presence.list().length === 1)
    const connId = presence.list()[0].connId ?? ''
    expect(hub.sendViewer(connId, { type: 'player:live' })).toBe(true)
    await waitFor(() => a.messages.length === 2)
    expect(a.messages[1]).toEqual({ type: 'player:live' })
    expect(b.messages).toHaveLength(1)
    expect(hub.sendViewer('khong-co', { type: 'player:live' })).toBe(false)
    a.ws.close()
    b.ws.close()
  })

  it('trang điều khiển sai token bị đóng với mã 4001', async () => {
    const control = connect('role=control&token=sai')
    expect(await control.closed).toBe(WS_CLOSE_INVALID_TOKEN)
    expect(hub.controlCount()).toBe(0)
  })

  it('trang điều khiển đúng token nhận dashboard, thấy máy xem mới vào', async () => {
    const control = connect('role=control&token=token-dung')
    await waitFor(() => control.messages.length === 1)
    const first = serverToControlSchema.parse(control.messages[0])
    expect(first.type === 'dashboard' && first.dashboard.lanUrl).toBe('http://192.168.1.10')

    const viewer = connect('role=viewer')
    await viewer.opened
    viewer.ws.send(JSON.stringify({ type: 'viewer:hello', tvId: 'ngoai-troi', tvName: 'Ngoài trời', device }))
    await waitFor(() =>
      control.messages.some((m) => {
        const parsed = serverToControlSchema.safeParse(m)
        return parsed.success && parsed.data.type === 'dashboard' && parsed.data.dashboard.viewers.length === 1
      }),
    )
    viewer.ws.close()
    control.ws.close()
  })

  it('lớp lời bài hát (overlay): nhận lời đang hiện ngay khi mở, rồi nhận lời mới; không tính là thiết bị xem', async () => {
    const overlay = connect('role=overlay')
    await waitFor(() => overlay.messages.length === 1)
    expect(overlay.messages[0]).toEqual({
      type: 'lyrics',
      display: { kind: 'lyrics', lines: ['Gần bên Chúa càng hơn,', 'nguyện theo Chúa không rời.'] },
    })
    hub.broadcastOverlays({ type: 'lyrics', display: null })
    await waitFor(() => overlay.messages.length === 2)
    expect(overlay.messages[1]).toEqual({ type: 'lyrics', display: null })
    expect(hub.viewerCount()).toBe(0)
    overlay.ws.close()
  })

  it('máy bị cho thoát: nhận control:revoked rồi bị đóng 4001', async () => {
    const control = connect('role=control&token=token-dung')
    await waitFor(() => control.messages.length === 1)
    hub.revokeControl('token-khac', 'kicked')
    expect(hub.controlCount()).toBe(1)
    hub.revokeControl('token-dung', 'kicked')
    expect(await control.closed).toBe(WS_CLOSE_INVALID_TOKEN)
    expect(control.messages.at(-1)).toEqual({ type: 'control:revoked', reason: 'kicked' })
    expect(hub.controlCount()).toBe(0)
  })

  it('khung xem trước OBS (preview): cần đúng token, mở là báo để bắt đầu chụp, nhận ảnh nhị phân, bị thoát thì ngắt', async () => {
    const stranger = connect('role=preview&token=sai')
    expect(await stranger.closed).toBe(WS_CLOSE_INVALID_TOKEN)
    const onOpen = vi.fn()
    hub.onPreviewOpen(onOpen)
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?role=preview&token=token-dung`)
    const pictures: string[] = []
    ws.on('message', (raw, isBinary) => pictures.push(`${isBinary}:${raw.toString()}`))
    const closed = new Promise<number>((resolve) => ws.once('close', (code) => resolve(code)))
    await waitFor(() => hub.previews.count() === 1)
    expect(onOpen).toHaveBeenCalledTimes(1)
    hub.previews.push(Buffer.from('ảnh'), true)
    await waitFor(() => pictures.length === 1)
    expect(pictures).toEqual(['true:ảnh'])
    hub.revokeControl('token-dung', 'kicked')
    expect(await closed).toBe(WS_CLOSE_INVALID_TOKEN)
    await waitFor(() => hub.previews.count() === 0)
  })

  it('hasControl: biết máy chính còn trang điều khiển nào đang mở', async () => {
    expect(hub.hasControl((token) => token === 'token-dung')).toBe(false)
    const control = connect('role=control&token=token-dung')
    await waitFor(() => control.messages.length === 1)
    expect(hub.hasControl((token) => token === 'token-dung')).toBe(true)
    expect(hub.hasControl(() => false)).toBe(false)
    control.ws.close()
    await waitFor(() => !hub.hasControl(() => true))
  })

  it('cửa sổ bị che, trang không gửi control:ping: trả lời ping của server vẫn giữ được phiên', async () => {
    const onControlPing = vi.fn()
    const quiet = createServer()
    const quietHub = createHub(quiet, {
      presence,
      getViewerState: () => ({ streamOnline: false, standbyText: '', ticker: null }),
      buildDashboard: vi.fn(),
      verifyControlToken: () => true,
      onControlPing,
      heartbeatMs: 20,
    })
    await new Promise<void>((resolve) => quiet.listen(0, '127.0.0.1', resolve))
    const ws = new WebSocket(`ws://127.0.0.1:${(quiet.address() as AddressInfo).port}/ws?role=control&token=may-chinh`)
    await waitFor(() => onControlPing.mock.calls.length >= 3)
    expect(onControlPing).toHaveBeenCalledWith('may-chinh')
    ws.close()
    quietHub.close()
    await new Promise((resolve) => quiet.close(resolve))
  })

  it('role lạ bị đóng', async () => {
    const stranger = connect('role=ai-do')
    expect(await stranger.closed).toBe(4000)
  })
})
