// Dữ liệu giả của ảnh / video thêm vào live (cùng chữ ký với mediaControls.ts). Chọn file nào cũng "gửi" ~1 giây rồi vào danh sách; video giả dài 12
// giây để thấy lúc hết. ?media=used: có sẵn 5 file buổi trước ở mục Đã dùng. ?obs=off: chưa mở OBS, file thêm vào nằm ở "Nguồn xem trước" (29/12).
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

const totalOf = (item: MediaView) => (item.seconds ?? 0) * 1000
const fromStart = (item: MediaView): MediaPlay | null => (item.kind === 'video' ? { state: 'playing', leftMs: totalOf(item), totalMs: totalOf(item) } : null)

/** Bấm chiếu nguồn: video chạy từ đầu; ẩn đi thì thôi (server làm việc này bằng cách hỏi OBS). */
export function playMockMedia(shownName: string): void {
  setMedia((media) => media.map((item) => ({ ...item, play: item.name === shownName ? fromStart(item) : null })))
  const shown = getDashboard().media.find((item) => item.name === shownName)
  if (shown) update((d) => ({ ...d, mediaStage: { ...d.mediaStage, chosen: shown.id } }))
}

/** Mỗi 2 giây 1 lần, như dashboard thật. */
export function tickMockMedia(stepMs: number): void {
  const step = (item: MediaView): MediaPlay | null => {
    if (item.play?.state !== 'playing') return item.play
    const left = (item.play.leftMs ?? 0) - stepMs
    if (left > 0) return { ...item.play, leftMs: left }
    return item.loop ? fromStart(item) : { ...item.play, state: 'ended', leftMs: 0 }
  }
  if (getDashboard().media.some((item) => item.play?.state === 'playing')) setMedia((media) => media.map((item) => ({ ...item, play: step(item) })))
}

/** Video mới thêm có tên trên bàn âm thanh, đang tắt tiếng (server: muteNew / mediaStage). */
function addSound({ kind, name }: MediaView): void {
  if (kind !== 'video' || getDashboard().studio.audio.some((audio) => audio.name === name)) return
  update((d) => ({ ...d, studio: { ...d.studio, audio: [...d.studio.audio, { name, volumeDb: 0, muted: true }] } }))
}

function place(item: MediaView): string | null {
  const { sources, obs } = getDashboard()
  addSound(item)
  if (obs.status !== 'ready' || !sources.scene) return null
  addMockSource({ id: 100 + Number.parseInt(item.id.slice(1), 10), name: item.name, kind: item.kind === 'image' ? 'image' : 'media', visible: false, rotation: 0, zoom: 100 })
  return sources.scene
}

/** Chưa mở OBS: để sẵn. */
function prepare(item: MediaView, wanted: boolean): MediaAdded {
  addSound(item)
  update((d) => ({ ...d, mediaStage: { ...d.mediaStage, prepared: [item.id, ...d.mediaStage.prepared.filter((id) => id !== item.id)] } }))
  if (wanted) playMockMedia(item.name)
  return { item, scene: null, shown: false, prepared: true }
}

/** OBS giả vừa mở xong: file đã để sẵn tự vào cảnh, video chạy tiếp đúng chỗ. */
export function placeMockPrepared(): void {
  const { media, mediaStage } = getDashboard()
  const items = [...mediaStage.prepared].reverse().map(find)
  update((d) => ({ ...d, mediaStage: { ...d.mediaStage, prepared: [] } }))
  for (const item of items) place(item)
  const chosen = items.find(({ id }) => id === mediaStage.chosen)
  if (!chosen) return
  showMockSource(chosen.name)
  patch(chosen.id, { play: media.find(({ id }) => id === chosen.id)?.play ?? null })
}

/** Như server: chưa phát thì chiếu luôn, đang phát thì để ẩn. */
function addAndShow(item: MediaView, wanted = true): MediaAdded {
  if (getDashboard().obs.status !== 'ready') return prepare(item, wanted)
  const scene = place(item)
  const shown = scene !== null && wanted && !getDashboard().obs.streaming
  if (shown) showMockSource(item.name)
  return { item, scene, shown, prepared: false }
}

/** Đang chiếu mà gỡ: chiếu lại camera (server nhớ nguồn trước đó). */
function leave(name: string): void {
  const { items } = getDashboard().sources
  if (!items.some((item) => item.name === name && item.visible)) return
  const others = items.filter((item) => item.name !== name)
  const back = others.find((item) => item.kind === 'camera') ?? others[0]
  if (back) showMockSource(back.name)
}

/** Bỏ khỏi danh sách để sẵn; đang chọn nó thì chuyển sang file còn lại gần nhất. */
function drop(id: string): void {
  update((d) => {
    const prepared = d.mediaStage.prepared.filter((other) => other !== id)
    return { ...d, mediaStage: { prepared, chosen: d.mediaStage.chosen === id ? (prepared[0] ?? null) : d.mediaStage.chosen } }
  })
}

export const mockMediaControls: MediaControls = {
  async uploadMedia(file, name, show, onPercent) {
    for (const percent of [20, 45, 80, 100]) {
      await delay(250)
      onPercent(percent)
    }
    const kind = file.type.startsWith('image/') ? 'image' : 'video'
    const item: MediaView = { id: `m${String(nextId++).padStart(5, '0')}`, name, kind, loop: kind === 'video', bytes: file.size, seconds: kind === 'video' ? SECONDS : null, play: null, url: URL.createObjectURL(file) , lightening: null}
    setMedia((media) => [item, ...media])
    return addAndShow(item, show)
  },
  async addMedia(id) {
    await delay()
    return addAndShow(find(id))
  },
  async showMedia(id) {
    await delay(150)
    if (getDashboard().obs.status === 'ready') showMockSource(find(id).name)
    else playMockMedia(find(id).name)
  },
  async takeOutMedia(id) {
    await delay()
    leave(find(id).name)
    removeMockSource(find(id).name)
    drop(id)
  },
  async removeMedia(id) {
    await delay()
    removeMockSource(find(id).name)
    drop(id)
    setMedia((media) => media.filter((item) => item.id !== id))
  },
  async loopMedia(id, loop) {
    await delay(150)
    patch(id, { loop })
  },
  async controlMedia(id, action) {
    await delay(150)
    const item = find(id)
    if (action === 'restart') patch(id, { play: fromStart(item) })
    else if (item.play) patch(id, { play: { ...item.play, state: action === 'pause' ? 'paused' : 'playing' } })
  },
  async seekMedia(id, atMs) {
    await delay(100)
    const { play } = find(id)
    if (play?.totalMs) patch(id, { play: { state: play.state === 'paused' ? 'paused' : 'playing', leftMs: play.totalMs - atMs, totalMs: play.totalMs } })
  },
}
