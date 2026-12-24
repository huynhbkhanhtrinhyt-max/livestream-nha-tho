import { describe, expect, it } from 'vitest'
import { DEFAULT_PROJECTOR_SETTINGS, type CameraView, type ProjectorView } from '../../../shared/protocol'
import type { FreeshowLag } from './freeshow/freeshowLag'
import { createLyricsDelay } from './lyricsDelay'

const projector = (id: string, change: Partial<ProjectorView> = {}): ProjectorView => ({
  id, name: 'LAPTOP-LOI', app: 'freeshow', online: true, problem: null, slide: null,
  settings: { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'lyrics' }, ...change,
})
const camera = (n: number, height: number, publishing = true): CameraView => ({
  id: `dt${n}`, name: `Điện thoại ${n}`, link: '', publishing, onAir: false, signal: 'ok',
  mode: { width: (height * 16) / 9, height, rate: 30 }, qualities: ['720', '1080', '2160'], maxQuality: null, rotation: 0,
})

function delay(state: FreeshowLag, cameras: CameraView[] = [], active = projector('freeshow:192.168.1.36'), source: 'network' | 'hdmi' = 'network') {
  return createLyricsDelay({ getLyrics: () => ({ activeId: active.id, projectors: [active], source }), lagOf: () => state, getCameras: () => cameras }).get()
}

describe('lyricsDelay', () => {
  it('bình thường thì không báo gì, dù điện thoại đang gửi 4K', () => {
    expect(delay(null, [camera(1, 2160)])).toBeNull()
  })

  it('chậm + có điện thoại gửi 4K: chỉ đúng máy gửi nặng nhất, đề nghị xuống 1080p', () => {
    expect(delay('unstable', [camera(1, 720), camera(2, 2160), camera(3, 1080)])).toEqual({
      state: 'unstable', machine: 'LAPTOP-LOI', cause: 'camera',
      camera: { id: 'dt2', name: 'Điện thoại 2', quality: '2160', reduceTo: '1080' },
    })
    expect(delay('slow', [camera(3, 1080)])?.camera).toMatchObject({ quality: '1080', reduceTo: '720' })
  })

  it('điện thoại đã ở 720p hoặc đã thôi gửi: đổ cho wifi của máy trình chiếu', () => {
    expect(delay('slow', [camera(1, 720), camera(2, 2160, false)])).toMatchObject({ cause: 'wifi', camera: null })
  })

  it('FreeShow trên máy chính: không đổ cho wifi hay điện thoại', () => {
    expect(delay('slow', [camera(1, 2160)], projector('freeshow:127.0.0.1'))).toMatchObject({ cause: 'main-pc', camera: null })
  })

  it('mất hẳn máy: không đổ cho điện thoại', () => {
    expect(delay('lost', [camera(1, 2160)])).toMatchObject({ state: 'lost', cause: 'wifi', camera: null })
  })

  it('đang Tắt trình chiếu, lấy slide qua HDMI, hoặc PowerPoint: không báo', () => {
    const off = projector('freeshow:192.168.1.36', { settings: { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'off' } })
    expect(delay('slow', [], off)).toBeNull()
    expect(delay('slow', [], undefined, 'hdmi')).toBeNull()
    expect(delay('slow', [], projector('ppt:MAY-2', { app: 'powerpoint' }))).toBeNull()
  })
})
