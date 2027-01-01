// Dữ liệu giả của bảng slide (kiểu "Máy này"): file PowerPoint và bài hát FreeShow đang mở trên máy chính.
import type { SlideDeck } from '@shared/protocol'
import { MOCK_LYRIC_SLIDES, MOCK_PROGRAM_SLIDES, MOCK_SONG_NAME } from './lyricsMock'

const GROUPS = ['intro', 'verse', 'chorus', 'verse']
const SONG_ID = 'bai-1'
const OTHER_SONGS = ['Chúa đến', 'Đêm huy hoàng', 'Giê-xu Chúa bình an', 'Huyền diệu đêm thánh', 'Liên khúc Giáng sinh', 'Ngài đến', 'Thi ca', 'Vinh danh Thiên Chúa trên các tầng trời, bình an cho người dưới thế']

export const MOCK_PPT_FILE = 'C:\\Bai\\1. BTC Duy Nhất Giêsu.pptx'
export const MOCK_OTHER_FILE = 'C:\\Bai\\2. Thông báo tuần này.pptx'

const MOCK_GAME_FILE = 'C:\\Bai\\3. Rung chuông vàng.pptx'

export function mockDeck(app: SlideDeck['app'], show: string): SlideDeck {
  if (app === 'powerpoint') {
    const showId = show || MOCK_PPT_FILE
    const texts = showId === MOCK_PPT_FILE ? MOCK_LYRIC_SLIDES : [...MOCK_PROGRAM_SLIDES, ...MOCK_LYRIC_SLIDES, ...MOCK_PROGRAM_SLIDES]
    const shows = [MOCK_PPT_FILE, MOCK_OTHER_FILE, MOCK_GAME_FILE].map((id) => ({ id, name: id.replace(/^.*\\|\.pptx$/g, ''), ...(id === MOCK_GAME_FILE && { kind: 'game' as const }) }))
    return { app, showId, title: shows.find(({ id }) => id === showId)?.name ?? '', shows, slides: texts.map(() => ({ text: '', group: null })) }
  }
  const shows = [{ id: SONG_ID, name: MOCK_SONG_NAME }, ...OTHER_SONGS.map((name, i) => ({ id: `bai-${i + 2}`, name }))]
  const song = shows.find(({ id }) => id === show) ?? shows[0]
  const texts = song.id === SONG_ID ? MOCK_LYRIC_SLIDES : [song.name, ...MOCK_LYRIC_SLIDES, ...MOCK_LYRIC_SLIDES]
  return { app, showId: song.id, title: song.name, shows, slides: texts.map((text, i) => ({ text, group: GROUPS[i % GROUPS.length] })) }
}

/** Ảnh slide giả: nền xanh, số slide to ở giữa. */
export const mockPicture = (index: number): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 225"><rect width="400" height="225" fill="hsl(${(index * 47) % 360} 45% 32%)"/><text x="200" y="135" font-size="72" font-family="sans-serif" font-weight="bold" text-anchor="middle" fill="white">${index}</text></svg>`)}`
