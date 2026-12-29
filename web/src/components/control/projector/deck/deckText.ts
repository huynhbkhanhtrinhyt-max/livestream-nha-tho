// Chữ của bảng slide (hàm thuần để test được).
import type { LyricsState, ProjectorApp, ProjectorView, SlideDeck } from '@shared/protocol'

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

const LOCAL_ID: Record<ProjectorApp, string> = { powerpoint: 'ppt:Máy chính', freeshow: 'freeshow:127.0.0.1' }

export const deviceOf = (lyrics: LyricsState, app: ProjectorApp): ProjectorView | null => lyrics.projectors.find((p) => p.id === LOCAL_ID[app]) ?? null

/** Đổi là người chiếu vừa mở bài / file khác: bảng slide tải lại theo. */
export const playingKey = (device: ProjectorView | null, playing: string | null): string => (device?.app === 'freeshow' ? `${device.slide?.showName ?? ''}|${device.slide?.total ?? ''}` : (playing ?? ''))

/** Slide nào của bảng đang nằm trên cửa sổ chiếu (đếm từ 1); null = không slide nào của bài này. */
export function currentIndex(deck: SlideDeck, device: ProjectorView | null, playing: string | null): number | null {
  const slide = device?.slide
  if (!slide?.index || slide.total !== deck.slides.length) return null
  if (deck.app === 'freeshow' ? slide.showName !== deck.title : playing?.toLowerCase() !== deck.showId?.toLowerCase()) return null
  return slide.index
}

/** So tên bài không cần gõ dấu: "chua den" thấy "Chúa đến". */
export const plain = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase().trim()

export const findShows = (shows: SlideDeck['shows'], search: string): SlideDeck['shows'] => {
  const words = plain(search).split(/\s+/)
  return shows.filter(({ name }) => words.every((word) => plain(name).includes(word)))
}
