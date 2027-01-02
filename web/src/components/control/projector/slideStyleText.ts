// Chữ cho 2 kiểu chiếu PowerPoint (Daniel chốt 1/1/2027). Hàm thuần để test được.
import type { DeckKind, SlideDeck, SlideStyle, SlideStyleState } from '@shared/protocol'

export const STYLES: SlideStyle[] = ['light', 'full', 'auto']
export const STYLE_LABEL: Record<SlideStyle, string> = { auto: 'Tự động', full: 'Đủ hiệu ứng', light: 'Nhẹ máy' }
export const STYLE_HINT: Record<SlideStyle, string> = {
  auto: 'Máy mạnh thì đủ hiệu ứng, máy yếu thì nhẹ máy.',
  full: 'Chiếu bằng PowerPoint thật. Máy yếu có thể bị giật.',
  light: 'Không cần mở PowerPoint, chuyển slide mờ dần, chữ không chạy hiệu ứng.',
}

/** Chữ trên ô chọn ở thẻ: đang dùng kiểu nào, và có phải máy tự chọn không. */
export function styleNow({ choice, now, today }: SlideStyleState): string {
  if (today && choice !== 'light') return 'Nhẹ máy (buổi này)'
  return choice === 'auto' ? `Tự động · ${STYLE_LABEL[now]}` : STYLE_LABEL[choice]
}

export const KIND_BADGE: Record<DeckKind, string> = { game: 'Game', effects: 'Hiệu ứng' }

export const KIND_ASK: Record<DeckKind, { title: string; text: string }> = {
  game: { title: 'Đây là game', text: 'Nên mở bằng PowerPoint để chơi được, đủ hiệu ứng và âm thanh.' },
  effects: { title: 'File này cần PowerPoint', text: 'Trong file có nhạc, video hoặc hiệu ứng bấm chuột. Nên mở bằng PowerPoint để chiếu đủ.' },
}

/** Bấm chiếu bài này thì phải hỏi trước không: đang ở kiểu Nhẹ máy mà file cần PowerPoint thật. null = cứ chiếu. */
export function needsPowerpoint(deck: SlideDeck, style: SlideStyleState): DeckKind | null {
  if (deck.app !== 'powerpoint' || style.now !== 'light') return null
  return deck.shows.find(({ id }) => id === deck.showId)?.kind ?? null
}
