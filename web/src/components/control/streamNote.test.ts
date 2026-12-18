import { describe, expect, it } from 'vitest'
import type { ObsState, StreamStats } from '@shared/protocol'
import { NO_SIGNAL_AFTER_MS } from './broadcastView'
import { describeStreamNote, isStreamDropped } from './streamNote'

const START = 1_000_000

const obs = (patch: Partial<ObsState> = {}): ObsState => ({
  status: 'ready',
  problem: null,
  streaming: true,
  startedAt: START,
  scenes: ['Màn chờ'],
  currentScene: 'Màn chờ',
  ...patch,
})

const stream = (patch: Partial<StreamStats> = {}): StreamStats => ({
  mediamtxUp: true,
  online: true,
  bitrateKbps: 3400,
  readers: 2,
  weak: false,
  ...patch,
})

describe('describeStreamNote', () => {
  it('đang phát tốt thì không báo gì', () => {
    expect(describeStreamNote(obs(), stream(), false, START + 60_000)).toBeNull()
  })

  it('online mà rơi gói nhiều thì báo Kết nối kém (vàng)', () => {
    const note = describeStreamNote(obs(), stream({ weak: true }), false, START + 60_000)
    expect(note).toMatchObject({ tone: 'weak' })
    expect(note?.text).toContain('Kết nối kém')
  })

  it('đang phát mà không có hình, chưa đủ 5 giây thì chưa báo', () => {
    expect(describeStreamNote(obs(), stream({ online: false }), false, START + 60_000)).toBeNull()
  })

  it('mới bấm phát: trong 12 giây đầu để khối trạng thái "Đang kết nối…" lo', () => {
    expect(describeStreamNote(obs(), stream({ online: false }), true, START + NO_SIGNAL_AFTER_MS - 1)).toBeNull()
  })

  it('mất hình quá 5 giây giữa chừng thì báo Mất kết nối (đỏ) kèm việc cần làm', () => {
    const note = describeStreamNote(obs(), stream({ online: false }), true, START + 60_000)
    expect(note).toMatchObject({ tone: 'lost' })
    expect(note?.text).toContain('DỪNG PHÁT')
  })

  it('máy chủ hình đã dừng thì chỉ cách bật lại hệ thống', () => {
    const note = describeStreamNote(obs(), stream({ online: false, mediamtxUp: false }), true, START + 60_000)
    expect(note?.text).toContain('tắt hệ thống live')
  })

  it('chưa phát sóng hoặc OBS chưa sẵn sàng thì không báo', () => {
    expect(isStreamDropped(obs({ streaming: false }), stream({ online: false }))).toBe(false)
    expect(isStreamDropped(obs({ status: 'off' }), stream({ online: false }))).toBe(false)
    expect(describeStreamNote(obs({ streaming: false }), stream({ online: false }), true, START + 60_000)).toBeNull()
  })
})
