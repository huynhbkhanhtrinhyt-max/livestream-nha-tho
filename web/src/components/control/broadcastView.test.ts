import { describe, expect, it } from 'vitest'
import type { ObsState, StreamStats } from '@shared/protocol'
import { describeBroadcast, NO_SIGNAL_AFTER_MS } from './broadcastView'

const NOW = 1_000_000

const obs = (patch: Partial<ObsState> = {}): ObsState => ({
  status: 'ready',
  problem: null,
  streaming: false,
  startedAt: null,
  scenes: ['Màn chờ', 'Camera 1'],
  currentScene: 'Màn chờ',
  autoStart: false, installed: true, hung: false,
  ...patch,
})

const stream = (patch: Partial<StreamStats> = {}): StreamStats => ({
  mediamtxUp: true,
  online: false,
  bitrateKbps: 0,
  readers: 0,
  weak: false,
  ...patch,
})

describe('describeBroadcast', () => {
  it('OBS chưa mở → nút Mở OBS', () => {
    const view = describeBroadcast(obs({ status: 'off' }), stream(), NOW)
    expect(view).toMatchObject({ title: 'OBS chưa mở', action: 'launch', actionDisabled: false })
  })

  it('tắt công tắc "Tự mở OBS": có cả Mở OBS lẫn MỞ OBS VÀ PHÁT; đang chờ thì Huỷ được, kể cả khi OBS vừa sẵn sàng', () => {
    expect(describeBroadcast(obs({ status: 'off' }), stream(), NOW, false)).toMatchObject({ action: 'open-start', tone: 'off' })
    expect(describeBroadcast(obs({ status: 'starting', autoStart: true }), stream(), NOW, false)).toMatchObject({ action: 'cancel', waiting: true })
    expect(describeBroadcast(obs({ autoStart: true }), stream(), NOW).action).toBe('cancel')
    expect(describeBroadcast(obs({ autoStart: true, streaming: true, startedAt: NOW }), stream({ online: true }), NOW).action).toBe('stop')
  })

  it('đang mở OBS → chờ, nút bị khoá', () => {
    const view = describeBroadcast(obs({ status: 'starting' }), stream(), NOW)
    expect(view).toMatchObject({ waiting: true, action: 'launching', actionDisabled: true })
  })

  it('lỗi kết nối OBS → hiện lý do + nút thử lại', () => {
    const view = describeBroadcast(obs({ status: 'error', problem: 'Sai mật khẩu kết nối OBS.' }), stream(), NOW)
    expect(view.action).toBe('retry')
    expect(view.detail).toContain('Sai mật khẩu kết nối OBS.')
  })

  it('OBS sẵn sàng, chưa phát → BẮT ĐẦU PHÁT', () => {
    const view = describeBroadcast(obs(), stream(), NOW)
    expect(view).toMatchObject({ title: 'Chưa phát sóng', action: 'start', actionDisabled: false, live: false })
  })

  it('máy chủ hình không chạy → khoá nút BẮT ĐẦU PHÁT, chỉ cách bật lại', () => {
    const view = describeBroadcast(obs(), stream({ mediamtxUp: false }), NOW)
    expect(view).toMatchObject({ title: 'Máy chủ hình chưa chạy', action: 'start', actionDisabled: true })
  })

  it('OBS phát + máy chủ có hình → ĐANG PHÁT SÓNG', () => {
    const view = describeBroadcast(obs({ streaming: true, startedAt: NOW - 5000 }), stream({ online: true }), NOW)
    expect(view).toMatchObject({ live: true, action: 'stop', tone: 'live' })
  })

  it('OBS vừa phát, máy chủ chưa có hình → đang kết nối', () => {
    const view = describeBroadcast(obs({ streaming: true, startedAt: NOW - 3000 }), stream(), NOW)
    expect(view).toMatchObject({ title: 'Đang kết nối…', waiting: true, action: 'stop' })
  })

  it(`quá ${NO_SIGNAL_AFTER_MS / 1000} giây vẫn chưa có hình → báo lỗi, gợi ý dừng rồi phát lại`, () => {
    const view = describeBroadcast(obs({ streaming: true, startedAt: NOW - NO_SIGNAL_AFTER_MS }), stream(), NOW)
    expect(view).toMatchObject({ title: 'Máy chủ chưa nhận được hình', action: 'stop', waiting: false })
  })

  it('chưa cài OBS / OBS bị treo: nói đúng tình trạng, có nút đúng việc; đang phát mà treo thì chỉ cảnh báo (1/1/2027)', () => {
    expect(describeBroadcast(obs({ status: 'off', installed: false }), stream(), NOW)).toMatchObject({ title: 'Máy chưa cài OBS', action: 'install' })
    expect(describeBroadcast(obs({ status: 'error', hung: true }), stream(), NOW)).toMatchObject({ title: 'OBS không trả lời', action: 'reopen' })
    const live = describeBroadcast(obs({ streaming: true, startedAt: NOW, hung: true }), stream({ online: true }), NOW)
    expect(live).toMatchObject({ live: true, action: 'stop' })
    expect(live.warning).toMatch(/không trả lời/)
  })
})
