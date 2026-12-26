// Dữ liệu giả của ảnh / video thêm vào live (cùng chữ ký với mediaControls.ts). Chọn file nào cũng "gửi" ~1 giây rồi vào danh sách; video giả dài 12
// giây để thấy lúc hết. ?media=used: có sẵn 4 file buổi trước ở mục Đã dùng.
import type { MediaPlay, MediaView } from '@shared/protocol'
import type { MediaControls } from './mediaControls'
import { addMockSource, removeMockSource } from './mockObsSources'
import { delay, getDashboard, update } from './mockStore'
import { ServiceError } from './types'

const SECONDS = 12
let nextId = 1

const setMedia = (change: (media: MediaView[]) => MediaView[]) => update((d) => ({ ...d, media: change(d.media) }))
const patch = (id: string, change: Partial<MediaView>) => setMedia((media) => media.map((item) => (item.id === id ? { ...item, ...change } : item)))
const find = (id: string): MediaView => {
  const item = getDashboard().media.find((entry) => entry.id === id)
  if (!item) throw new ServiceError('Không còn ảnh / video này.')
  return item
}

/** Bấm chiếu nguồn: video chạy từ đầu; ẩn đi thì thôi (server làm việc này bằng cách hỏi OBS). */
export function playMockMedia(shownName: string): void {
  setMedia((media) => media.map((item) => ({ ...item, play: item.name === shownName && item.kind === 'video' ? { state: 'playing', leftMs: (item.seconds ?? 0) * 1000 } : null })))
}

/** Mỗi 2 giây 1 lần, như dashboard thật. */
export function tickMockMedia(stepMs: number): void {
  const step = (item: MediaView): MediaPlay | null => {
    if (item.play?.state !== 'playing') return item.play
    const left = (item.play.leftMs ?? 0) - stepMs
    if (left > 0) return { state: 'playing', leftMs: left }
    return item.loop ? { state: 'playing', leftMs: (item.seconds ?? 0) * 1000 } : { state: 'ended', leftMs: 0 }
  }
  if (getDashboard().media.some((item) => item.play?.state === 'playing')) setMedia((media) => media.map((item) => ({ ...item, play: step(item) })))
}

function place(item: MediaView): string | null {
  const { sources, obs } = getDashboard()
  if (obs.status !== 'ready' || !sources.scene) return null
  addMockSource({ id: 100 + Number.parseInt(item.id.slice(1), 10), name: item.name, kind: item.kind === 'image' ? 'image' : 'media', visible: false, rotation: 0, zoom: 100 })
  return sources.scene
}

export const mockMediaControls: MediaControls = {
  async uploadMedia(file, name, onPercent) {
    for (const percent of [20, 45, 80, 100]) {
      await delay(250)
      onPercent(percent)
    }
    const kind = file.type.startsWith('image/') ? 'image' : 'video'
    const item: MediaView = { id: `m${String(nextId++).padStart(5, '0')}`, name, kind, loop: false, bytes: file.size, seconds: kind === 'video' ? SECONDS : null, play: null }
    setMedia((media) => [item, ...media])
    return { item, scene: place(item) }
  },
  async addMedia(id) {
    await delay()
    const item = find(id)
    return { item, scene: place(item) }
  },
  async takeOutMedia(id) {
    await delay()
    removeMockSource(find(id).name)
  },
  async removeMedia(id) {
    await delay()
    removeMockSource(find(id).name)
    setMedia((media) => media.filter((item) => item.id !== id))
  },
  async loopMedia(id, loop) {
    await delay(150)
    patch(id, { loop })
  },
  async controlMedia(id, action) {
    await delay(150)
    const item = find(id)
    if (action === 'restart') patch(id, { play: { state: 'playing', leftMs: (item.seconds ?? 0) * 1000 } })
    else if (item.play) patch(id, { play: { ...item.play, state: action === 'pause' ? 'paused' : 'playing' } })
  },
}
