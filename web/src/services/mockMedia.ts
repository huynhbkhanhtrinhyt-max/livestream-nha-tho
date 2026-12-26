// Dữ liệu giả của ảnh / video thêm vào live (cùng chữ ký với mediaControls.ts). Chọn file nào cũng "gửi" ~1 giây rồi vào danh sách; video giả dài 12
// giây để thấy lúc hết. ?media=used: có sẵn 4 file buổi trước ở mục Đã dùng.
import type { MediaAdded, MediaPlay, MediaView } from '@shared/protocol'
import type { MediaControls } from './mediaControls'
import { addMockSource, removeMockSource, showMockSource } from './mockObsSources'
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

/** Như server: chưa phát thì chiếu luôn, đang phát thì để ẩn. */
function addAndShow(item: MediaView, wanted = true): MediaAdded {
  const scene = place(item)
  const shown = scene !== null && wanted && !getDashboard().obs.streaming
  if (shown) showMockSource(item.name)
  return { item, scene, shown }
}

/** Đang chiếu mà gỡ: chiếu lại camera (server nhớ nguồn trước đó). */
function leave(name: string): void {
  const { items } = getDashboard().sources
  if (!items.some((item) => item.name === name && item.visible)) return
  const others = items.filter((item) => item.name !== name)
  const back = others.find((item) => item.kind === 'camera') ?? others[0]
  if (back) showMockSource(back.name)
}

export const mockMediaControls: MediaControls = {
  async uploadMedia(file, name, show, onPercent) {
    for (const percent of [20, 45, 80, 100]) {
      await delay(250)
      onPercent(percent)
    }
    const kind = file.type.startsWith('image/') ? 'image' : 'video'
    const item: MediaView = { id: `m${String(nextId++).padStart(5, '0')}`, name, kind, loop: false, bytes: file.size, seconds: kind === 'video' ? SECONDS : null, play: null }
    setMedia((media) => [item, ...media])
    return addAndShow(item, show)
  },
  async addMedia(id) {
    await delay()
    return addAndShow(find(id))
  },
  async showMedia(id) {
    await delay(150)
    showMockSource(find(id).name)
  },
  async takeOutMedia(id) {
    await delay()
    leave(find(id).name)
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
