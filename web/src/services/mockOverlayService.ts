// Lớp trình chiếu giả cho trang /loi-bai-hat: lần lượt lời 2 dòng → slide góc → cả slide → trống, mỗi 4 giây.
// ?che-do=loi|goc|full để đứng yên ở 1 chế độ khi duyệt giao diện.
import { layoutLyrics, type OverlayDisplay } from '@shared/protocol'
import { MOCK_LYRIC_SLIDES } from '@/mocks/lyricsMock'
import type { OverlayService } from './types'

function sequence(): Array<OverlayDisplay | null> {
  const lyrics = MOCK_LYRIC_SLIDES.map((text): OverlayDisplay => ({ kind: 'lyrics', lines: layoutLyrics(text) }))
  const corner: OverlayDisplay = { kind: 'slide', size: 'corner', version: 1 }
  const full: OverlayDisplay = { kind: 'slide', size: 'full', version: 2 }
  const only = new URLSearchParams(window.location.search).get('che-do')
  if (only === 'loi') return lyrics
  if (only === 'goc') return [corner]
  if (only === 'full') return [full]
  return [...lyrics, corner, full, null]
}

export const mockOverlayService: OverlayService = {
  subscribeDisplay(onDisplay) {
    const items = sequence()
    let index = 0
    const show = () => onDisplay(items[index++ % items.length])
    show()
    const timer = setInterval(show, 4000)
    return () => clearInterval(timer)
  },
}
