// Phần mock của thư mục PowerPoint / FreeShow và file của FreeShow (cùng chữ ký với slideControls.ts, 29/12).
import type { FreeshowFile, SlideFolder } from '@shared/protocol'
import { setLyrics } from './mockLyricsState'
import { delay, getDashboard } from './mockStore'
import type { SlideControls } from './slideControls'
import { ServiceError } from './types'

let folders: SlideFolder[] = [
  { kind: 'powerpoint', labels: ['Documents\\Powerpoint'], count: 2, chosen: false, missing: false },
  { kind: 'shows', labels: ['Documents\\FreeShow\\Shows'], count: 9, chosen: false, missing: false },
  { kind: 'backgrounds', labels: ['Documents\\FreeShow\\Media', 'Documents\\FreeShow\\Background'], count: 4, chosen: false, missing: false },
  { kind: 'audio', labels: ['Documents\\FreeShow\\Audio'], count: 2, chosen: false, missing: false },
]
const MEDIA: FreeshowFile[] = [
  { id: 'a000000000000001', name: '01-dem-giang-sinh-bet-le-hem-khong-chu-1920x1080-20s-loop', kind: 'video', seconds: 20 },
  { id: 'a000000000000002', name: '03-thien-su-hien-ra-voi-muc-dong', kind: 'video', seconds: 20 },
  { id: 'a000000000000003', name: '04-chua-gie-xu-trong-mang-co', kind: 'video', seconds: 21 },
  { id: 'a000000000000004', name: 'Thông báo tuần này', kind: 'image', seconds: null },
]
const AUDIO: FreeshowFile[] = [
  { id: 'b000000000000001', name: 'Nhạc chờ trước giờ lễ', kind: 'audio', seconds: 200 },
  { id: 'b000000000000002', name: 'Nhạc kết', kind: 'audio', seconds: 165 },
]
let playing: string | null = null

type Local = ReturnType<typeof getDashboard>['lyrics']['local']
const patchLocal = (patch: Partial<Local>) => setLyrics((l) => ({ ...l, local: { ...l.local, ...patch } }))

export const mockSlideFolders: Pick<
  SlideControls,
  'loadFolders' | 'pickFolder' | 'openFolder' | 'freeshowFiles' | 'freeshowPicture' | 'playFreeshowMedia' | 'clearFreeshowMedia' | 'playFreeshowAudio' | 'controlFreeshowAudio'
> = {
  async loadFolders() {
    await delay(150)
    return folders
  },
  async pickFolder(kind) {
    await delay(800)
    folders = folders.map((folder) => (folder.kind === kind ? { ...folder, labels: ['Documents\\Lễ Chúa Nhật 03-01'], chosen: kind !== 'shows' } : folder))
    patchLocal({ folderStamp: String(Date.now()) })
    return { changed: true, folders }
  },
  async openFolder() {
    await delay(150)
  },
  async freeshowFiles() {
    await delay(200)
    return { media: MEDIA, audio: AUDIO, playing }
  },
  async freeshowPicture(id) {
    await delay(80)
    const n = Number(id.at(-1))
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 225"><rect width="400" height="225" fill="hsl(${215 + n * 25} 55% ${14 + n * 5}%)"/><circle cx="${90 * n}" cy="60" r="16" fill="#fde68a"/></svg>`)}`
  },
  async playFreeshowMedia(id) {
    await delay(200)
    playing = id
    patchLocal({ front: 'freeshow', playing: null })
  },
  async clearFreeshowMedia() {
    await delay(150)
    playing = null
  },
  async playFreeshowAudio(id) {
    await delay(150)
    const file = AUDIO.find((entry) => entry.id === id)
    if (!file) throw new ServiceError('Không thấy file này nữa.')
    patchLocal({ music: { id, name: file.name, paused: false } })
  },
  async controlFreeshowAudio(action) {
    await delay(100)
    const { music } = getDashboard().lyrics.local
    if (music) patchLocal({ music: action === 'stop' ? null : { ...music, paused: action === 'pause' } })
  },
}
