// Chữ của bảng slide (hàm thuần để test được).
import type { DeckPrepState, FreeshowPrepState, LyricsState, ProjectorApp, ProjectorView, SlideDeck } from '@shared/protocol'

const GROUP_LABEL: Record<string, string> = {
  verse: 'Câu',
  pre_chorus: 'Tiền điệp khúc',
  chorus: 'Điệp khúc',
  bridge: 'Đoạn nối',
  intro: 'Mở đầu',
  outro: 'Kết',
  tag: 'Láy lại',
  break: 'Nghỉ',
}

/** Đoạn của bài hát bằng tiếng Việt; tên tự đặt trong FreeShow thì giữ nguyên. */
export const groupLabel = (group: string | null): string => (group ? (GROUP_LABEL[group.toLowerCase().replace(/[\s-]+/g, '_')] ?? group) : '')

/** Bài phần mềm tự chiếu (FreeShow đang tắt, hoặc PowerPoint chiếu bằng ảnh) đứng trước, rồi tới phần mềm đang mở. */
const LOCAL_IDS: Record<ProjectorApp, string[]> = { powerpoint: ['freeshow:tu-chieu', 'ppt:Máy chính'], freeshow: ['freeshow:tu-chieu', 'freeshow:127.0.0.1'] }

export function deviceOf(lyrics: LyricsState, app: ProjectorApp): ProjectorView | null {
  const found = LOCAL_IDS[app].map((id) => lyrics.projectors.find((p) => p.id === id && p.app === app))
  return found.find((device) => device !== undefined) ?? null
}

/** Đổi là người chiếu vừa mở bài / file khác: bảng slide tải lại theo. */
export const playingKey = (device: ProjectorView | null, playing: string | null): string => (device?.app === 'freeshow' ? `${device.slide?.showName ?? ''}|${device.slide?.total ?? ''}` : (playing ?? ''))

/** Bài đang xem trong bảng có phải bài đang nằm trên máy chiếu không. */
export function isPlaying(deck: SlideDeck, device: ProjectorView | null, playing: string | null): boolean {
  if (!device?.slide?.index) return false
  return deck.app === 'freeshow' ? device.slide.showName === deck.title : playing?.toLowerCase() === deck.showId?.toLowerCase()
}

/** Slide nào của bảng đang nằm trên cửa sổ chiếu (đếm từ 1); null = không slide nào của bài này. */
export function currentIndex(deck: SlideDeck, device: ProjectorView | null, playing: string | null): number | null {
  const slide = device?.slide
  if (!slide?.index || slide.total !== deck.slides.length) return null
  return isPlaying(deck, device, playing) ? slide.index : null
}

/** Bài này đã mở sẵn chưa; chưa thì bấm chiếu phải chờ một chút. */
export const isPending = (prep: DeckPrepState | null, showId: string | null): boolean => prep?.pending.some((id) => id.toLowerCase() === showId?.toLowerCase()) ?? false

export function describePrep(prep: DeckPrepState | null, opening: string | null): string {
  if (opening) return `Đang mở "${opening}", xong sẽ tự chiếu…`
  if (!prep) return ''
  const progress = `Đang chuẩn bị PowerPoint ${prep.percent}% · xong ${prep.done}/${prep.total} bài`
  return prep.paused ? `${progress} · làm tiếp khi slide đứng yên` : progress
}

const FREESHOW_PARTS: Record<keyof FreeshowPrepState, [name: string, unit: string]> = { shows: ['bài hát', 'bài'], media: ['Media', 'file'], audio: ['âm thanh', 'bài'] }

export function describeFreeshowPrep(prep: FreeshowPrepState, part: keyof FreeshowPrepState): string {
  const progress = prep[part]
  if (!progress) return ''
  const [name, unit] = FREESHOW_PARTS[part]
  return `Đang chuẩn bị ${name} ${progress.percent}% · xong ${progress.done}/${progress.total} ${unit}`
}

/** So tên bài không cần gõ dấu: "chua den" thấy "Chúa đến". */
export const plain = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase().trim()

export const findShows = (shows: SlideDeck['shows'], search: string): SlideDeck['shows'] => {
  const words = plain(search).split(/\s+/)
  return shows.filter(({ name }) => words.every((word) => plain(name).includes(word)))
}
