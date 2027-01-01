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
  autoStart: false, installed: true, hung: false,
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

describe('hình giật vì máy chính quá tải (Daniel gặp 22/12)', () => {
  const lag = { cause: 'encoder' as const, droppedPercent: 20, heavyCameras: [{ name: 'Camera USB', detail: '1920x1080, 60 hình/giây' }], obsFps: 30 }
  const note = (patch: Partial<typeof lag>) => describeStreamNote(obs(), stream({ lag: { ...lag, ...patch } }), false, START + 60_000)

  it('do camera: nói tên + mức đang đặt, có nút giảm', () => {
    expect(note({})).toMatchObject({ tone: 'weak', canLighten: true })
    expect(note({})?.text).toMatch(/Camera "Camera USB" đang đặt 1920x1080, 60 hình\/giây/)
  })

  it('do OBS đặt 60: chỉ chỗ sửa trong OBS; không rõ thì nhắc tắt bớt chương trình', () => {
    expect(note({ heavyCameras: [], obsFps: 60 })?.text).toMatch(/OBS đặt 60 hình\/giây/)
    expect(note({ heavyCameras: [] })?.text).toMatch(/Tắt bớt chương trình/)
    expect(note({ heavyCameras: [] })?.canLighten).toBeUndefined()
  })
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
