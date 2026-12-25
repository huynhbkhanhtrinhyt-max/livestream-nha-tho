// Lớp trình chiếu giả cho trang /loi-bai-hat: lần lượt tựa đề → lời 2 dòng → cửa sổ nhỏ → toàn màn hình → trống,
// mỗi 4 giây. ?che-do=tua-de|loi|goc|full|xanh để đứng yên ở 1 chế độ khi duyệt giao diện (xanh = cửa sổ nhỏ có
// xoá nền xanh).
import { layoutLyrics, parseTitle, type OverlayDisplay } from '@shared/protocol'
import { MOCK_LYRIC_SLIDES, MOCK_SONG_NAME } from '@/mocks/lyricsMock'
import type { OverlayService } from './types'

type SlideDisplay = Extract<OverlayDisplay, { kind: 'slide' }>

const WINDOW: SlideDisplay = { kind: 'slide', size: 'window', corner: 'top-right', scale: 'medium', chroma: false, version: 1 }

function sequence(): Array<OverlayDisplay | null> {
  const title: OverlayDisplay = { kind: 'title', ...parseTitle(MOCK_LYRIC_SLIDES[0], { showName: MOCK_SONG_NAME }) }
  const lyrics = MOCK_LYRIC_SLIDES.slice(1).map((text): OverlayDisplay => ({ kind: 'lyrics', lines: layoutLyrics(text) }))
  const full: SlideDisplay = { ...WINDOW, size: 'full', version: 2 }
  const green: SlideDisplay = { ...WINDOW, corner: 'bottom-left', chroma: true }
  const only = new URLSearchParams(window.location.search).get('che-do')
  if (only === 'tua-de') return [title]
  if (only === 'loi') return lyrics
  if (only === 'goc') return [WINDOW]
  if (only === 'full') return [full]
  if (only === 'xanh') return [green]
  return [title, ...lyrics, WINDOW, full, null]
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
  /** ?xoay=90: đứng yên ở 1 góc. */
  subscribeCameraRotation(_cameraPath, onRotation) {
    onRotation(Number(new URLSearchParams(window.location.search).get('xoay') ?? 0))
    return () => {}
  },
}
