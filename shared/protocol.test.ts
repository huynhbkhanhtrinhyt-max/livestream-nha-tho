import { describe, expect, it } from 'vitest'
import {
  clientMessageSchema,
  DEFAULT_HDMI_STATE, DEFAULT_LOCAL_STATE,
  DEFAULT_STANDBY_LOOK,
  EMPTY_MEDIA_STAGE,
  dashboardSchema,
  loginBodySchema,
  obsStateSchema,
  serverToControlSchema,
  serverToViewerSchema,
  tickerBodySchema,
  type Dashboard,
  type DeviceInfo,
} from './protocol'

const device: DeviceInfo = {
  kind: 'lg-webos',
  label: 'LG TV',
  webrtc: false,
  hlsNative: true,
  mse: true,
  ua: 'Web0S',
  screen: '1920x1080',
}

const dashboard: Dashboard = {
  lanUrl: 'http://192.168.1.10',
  internet: 'ok',
  obs: { status: 'ready', problem: null, streaming: true, startedAt: 1, scenes: ['Màn chờ', 'Camera 1'], currentScene: 'Camera 1', autoStart: false, installed: true, hung: false },
  stream: { mediamtxUp: true, online: true, bitrateKbps: 3500, readers: 3, weak: false },
  viewers: [{ tvId: 'tang-3', tvName: 'Tầng 3', device, playback: 'hls', state: 'playing', quality: 'good', connectedAt: 2 }],
  viewersLost: [{ tvId: 'tang-4', tvName: 'Tầng 4', lostAt: 5 }],
  restream: {
    facebook: { configured: true, state: 'running', since: 3, lastError: null },
    youtube: { configured: false, state: 'stopped', since: null, lastError: null },
  },
  ticker: { id: 't1', text: 'Thánh lễ bắt đầu sau 15 phút', repeat: 2, startedAt: 4 },
  tickerPresets: [{ id: 'mac-dinh-1', text: 'Chương trình sẽ bắt đầu sau 15 phút nữa' }],
  standby: { look: DEFAULT_STANDBY_LOOK, image: null, video: null, logo: null, job: { state: 'idle', percent: 0, error: null } },
  controllers: [{ id: 'id-1', deviceName: 'Máy chính', isMainPc: true, since: 1 }],
  lyrics: {
    activeId: 'freeshow:192.168.1.23',
    projectors: [
      {
        id: 'freeshow:192.168.1.23',
        name: 'LAPTOP-CHIEU',
        app: 'freeshow',
        online: true,
        problem: null,
        settings: { mode: 'lyrics', corner: 'top-right', size: 'medium' },
        slide: { text: 'Chúc Tôn Chúa', index: 1, total: 9, kind: 'lyrics', showName: 'Chúc Tôn', hasImage: true },
      },
    ],
    display: { kind: 'lyrics', lines: ['Chúc Tôn Chúa'] },
    inObs: true,
    scanning: false,
    source: 'network',
    hdmi: DEFAULT_HDMI_STATE,
  local: DEFAULT_LOCAL_STATE,
  },
  votes: { current: null, elections: [], canUndo: false, canRedo: false, showing: false },
  power: { level: 'ok', cpu: 10, ramUsedGb: 6, ramGb: 16 },
  lyricsDelay: { state: 'slow', machine: 'LAPTOP-CHIEU', cause: 'camera', camera: { id: 'dt1', name: 'Điện thoại 1', quality: '2160', reduceTo: '1080' } },
  studio: {
    audio: [{ name: 'Bàn mixer', volumeDb: -3, muted: false }],
    cameras: [
      {
        id: 'dt1',
        name: 'Điện thoại 1',
        link: 'https://192.168.1.10:8443/camera/abc234',
        publishing: true,
        onAir: false,
        signal: 'ok',
        mode: { width: 3840, height: 2160, rate: 30 },
        qualities: ['720', '1080', '2160'],
        maxQuality: null,
        rotation: 90,
      },
    ],
  },
  media: [],
  mediaStage: EMPTY_MEDIA_STAGE,
  autoOpenObs: true,
  cameraWindow: { available: true, on: true, corner: 'bottom-right', size: 'medium' },
  sources: { scene: 'Scene', items: [{ id: 5, name: 'Video Capture Device', kind: 'camera', visible: true, rotation: 0, zoom: 100 }] },
  remoteView: { state: 'off', note: null, link: null, resolution: '480', approval: false, viewers: [], waiting: [] },
}

describe('protocol', () => {
  it('dashboard đầy đủ hợp lệ, gói trong message "dashboard"', () => {
    expect(dashboardSchema.safeParse(dashboard).success).toBe(true)
    expect(serverToControlSchema.safeParse({ type: 'dashboard', dashboard }).success).toBe(true)
  })

  it('trạng thái OBS dùng status (off/starting/ready/error), không còn "connected"', () => {
    expect(obsStateSchema.safeParse({ ...dashboard.obs, status: 'error', problem: 'Sai mật khẩu kết nối OBS' }).success).toBe(true)
    expect(obsStateSchema.safeParse({ ...dashboard.obs, status: 'connected' }).success).toBe(false)
    expect(dashboardSchema.safeParse({ ...dashboard, stream: { online: true, bitrateKbps: 1, readers: 0 } }).success).toBe(false)
  })

  it('viewer:hello: tvId chỉ chữ thường, số, gạch ngang; tên 1–40 ký tự', () => {
    const hello = { type: 'viewer:hello', tvId: 'tang-2', tvName: 'Tầng 2', device }
    expect(clientMessageSchema.safeParse(hello).success).toBe(true)
    expect(clientMessageSchema.safeParse({ ...hello, tvId: 'Tầng 2' }).success).toBe(false)
    expect(clientMessageSchema.safeParse({ ...hello, tvName: '' }).success).toBe(false)
    expect(clientMessageSchema.safeParse({ ...hello, tvName: 'x'.repeat(41) }).success).toBe(false)
  })

  it('message lạ bị từ chối', () => {
    expect(clientMessageSchema.safeParse({ type: 'xoa-het' }).success).toBe(false)
    expect(serverToViewerSchema.safeParse({ type: 'stream:status' }).success).toBe(false)
    expect(serverToViewerSchema.parse({ type: 'player:restart' })).toEqual({ type: 'player:restart' })
  })

  it('chữ chạy: cắt khoảng trắng, mặc định chạy 2 lần, tối đa 5 lần và 200 ký tự', () => {
    expect(tickerBodySchema.parse({ text: '  Mời thiếu nhi  ' })).toEqual({ text: 'Mời thiếu nhi', repeat: 2 })
    expect(tickerBodySchema.safeParse({ text: 'x', repeat: 6 }).success).toBe(false)
    expect(tickerBodySchema.safeParse({ text: 'x'.repeat(201) }).success).toBe(false)
    expect(tickerBodySchema.safeParse({ text: '   ' }).success).toBe(false)
  })

  it('đăng nhập: PIN 4–8 chữ số (PIN giả), không có PIN vẫn hợp lệ cho máy chính', () => {
    expect(loginBodySchema.safeParse({ pin: '5678', deviceName: 'iPhone' }).success).toBe(true)
    expect(loginBodySchema.safeParse({ deviceName: 'Máy chính' }).success).toBe(true)
    expect(loginBodySchema.safeParse({ pin: '12a4', deviceName: 'iPhone' }).success).toBe(false)
    expect(loginBodySchema.safeParse({ pin: '123', deviceName: 'iPhone' }).success).toBe(false)
  })
})
