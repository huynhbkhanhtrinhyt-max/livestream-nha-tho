// Máy trình chiếu giả (slide tự viết, không lấy từ bài hát thật) để duyệt bảng "Thiết bị trình chiếu" khi chạy mock:
// 1 máy FreeShow chiếu bài hát, 1 laptop PowerPoint chiếu chương trình (có cả slide home, slide mục chương trình).
import {
  classifySlide,
  DEFAULT_PROJECTOR_SETTINGS,
  type LyricsState,
  type ProjectorView,
  type SlideContext,
} from '@shared/protocol'
import { initialMockLocal, mockLocalProjector, type MockLocalScenario } from './localSlidesMock'
import { initialMockHdmi } from './sourcesMock'

/** ?lyrics=noimage: FreeShow ở "Cửa sổ nhỏ" nhưng chưa gửi ảnh slide · ?lyrics=offline: FreeShow (đang lên hình) mất kết nối. */
export type MockLyricsIssue = 'noimage' | 'offline'

export const MOCK_FREESHOW_ID = 'freeshow:192.168.1.23'
export const MOCK_PPT_ID = 'ppt:Laptop trình chiếu (MAY-CHIEU)'
export const MOCK_SONG_NAME = 'Đêm Đông An Lành'

/** Slide bài hát trên máy FreeShow (slide 1 là tựa đề). */
export const MOCK_LYRIC_SLIDES = [
  'ĐÊM ĐÔNG AN LÀNH\nTrình bày: Ban hát',
  'Đêm nay bên nhau\ncùng hát lên lời ca,\nmừng vui an lành\ntràn khắp muôn nhà.',
  'Ngọn nến lung linh\nsoi sáng trong đêm thâu,',
  'Ta cùng chung tay\nthắp lên niềm tin yêu,\nbình an cho nhau\nsuốt cả cuộc đời.',
]

/** Slide chương trình trên laptop PowerPoint (home, mục chương trình: máy tự ẩn khi "Lời tự động"). */
export const MOCK_PROGRAM_SLIDES = ['CHƯƠNG TRÌNH ĐÊM GIÁNG SINH\rGiảng luận: Mục sư Quản nhiệm', 'Cầu Nguyện', 'Chào Mừng']

export const freeshowContext = (index: number): SlideContext => ({
  app: 'freeshow',
  category: 'song',
  showName: MOCK_SONG_NAME,
  isFirst: index === 1,
})
export const PPT_CONTEXT: SlideContext = { app: 'powerpoint' }

/** Dòng slide trong bảng máy, cho slide thứ `index` (1-based) của danh sách. */
export function mockSlide(slides: string[], index: number, ctx: SlideContext, hasImage = true): ProjectorView['slide'] {
  const text = slides[index - 1]
  return {
    text,
    index,
    total: slides.length,
    kind: classifySlide(text, ctx),
    showName: ctx.showName ?? null,
    hasImage,
  }
}

/** Ban đầu: máy FreeShow lên hình (đang Tắt), laptop PowerPoint chờ sẵn. ?lyrics=none: chưa có máy nào. */
export function initialMockLyrics(
  noLyrics: boolean,
  obsReady: boolean,
  issue: MockLyricsIssue | null = null,
  slide: MockLocalScenario | null = null,
): LyricsState {
  const projectors: ProjectorView[] = noLyrics
    ? []
    : [
        {
          id: MOCK_FREESHOW_ID,
          name: 'LAPTOP-LOI',
          app: 'freeshow',
          online: issue !== 'offline',
          problem: null,
          settings: { ...DEFAULT_PROJECTOR_SETTINGS, mode: issue === 'noimage' ? 'window' : 'off' },
          slide: issue === 'offline' ? null : mockSlide(MOCK_LYRIC_SLIDES, 2, freeshowContext(2), issue !== 'noimage'),
        },
        {
          id: MOCK_PPT_ID,
          name: 'Laptop trình chiếu (MAY-CHIEU)',
          app: 'powerpoint',
          online: true,
          problem: null,
          settings: { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'window' },
          slide: mockSlide(MOCK_PROGRAM_SLIDES, 1, PPT_CONTEXT),
        },
        // Máy đã mất nối (để thử nút Gỡ).
        {
          id: 'ppt:Laptop cũ (MAY-2)',
          name: 'Laptop cũ (MAY-2)',
          app: 'powerpoint',
          online: false,
          problem: null,
          settings: { ...DEFAULT_PROJECTOR_SETTINGS },
          slide: null,
        },
      ]
  if (slide === 'freeshow' || slide === 'both') projectors.push(mockLocalProjector(mockSlide(MOCK_LYRIC_SLIDES, 2, freeshowContext(2)), 'freeshow'))
  if (slide && slide !== 'idle' && slide !== 'freeshow') projectors.push(mockLocalProjector(mockSlide(MOCK_LYRIC_SLIDES, 2, PPT_CONTEXT)))
  return {
    activeId: noLyrics ? null : MOCK_FREESHOW_ID,
    projectors,
    display: null,
    inObs: obsReady ? !noLyrics : null,
    scanning: false,
    source: slide ? 'local' : 'network',
    hdmi: initialMockHdmi(obsReady),
    local: initialMockLocal(slide),
  }
}
