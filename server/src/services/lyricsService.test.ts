import { describe, expect, it } from 'vitest'
import type { OverlayDisplay } from '../../../shared/protocol'
import { createLyricsService, IMAGE_GRACE_MS, SENDER_TIMEOUT_MS } from './lyricsService'

function setup() {
  let clock = 1_000_000
  const lyrics = createLyricsService({ now: () => clock })
  const shown: Array<OverlayDisplay | null> = []
  lyrics.onDisplay((display) => shown.push(display))
  return { lyrics, shown, advance: (ms: number) => (clock += ms) }
}

const LAPTOP = 'Laptop trình chiếu'
const slide = (text: string, index: number | null = 2, graphic = false) => ({ text, index, total: index ? 8 : null, graphic })
const lines = (...l: string[]): OverlayDisplay => ({ kind: 'lyrics', lines: l })
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0])

describe('lyricsService', () => {
  it('đang Tắt: nhận slide nhưng không vẽ gì lên hình', () => {
    const { lyrics, shown } = setup()
    lyrics.pushSlide(LAPTOP, slide('Gần bên Chúa càng hơn,\rnguyện theo Chúa không rời.'))
    expect(shown).toEqual([])
    expect(lyrics.getState()).toMatchObject({ mode: 'off', display: null, sender: { deviceName: LAPTOP, online: true } })
    expect(lyrics.getState().slide).toMatchObject({ index: 2, kind: 'lyrics' })
  })

  it('Chỉ lời: slide đang chiếu hiện ngay, đổi slide thì đổi lời, Tắt thì ẩn', () => {
    const { lyrics, shown } = setup()
    lyrics.pushSlide(LAPTOP, slide('Gần bên Chúa càng hơn,\rnguyện theo Chúa không rời.'))
    lyrics.setMode('lyrics')
    lyrics.pushSlide(LAPTOP, slide('Lòng con khao khát\rđược tôn thờ Ngài,\rđể lắng nghe Cha\rgọi con là bạn.', 3))
    lyrics.setMode('off')
    expect(shown).toEqual([
      lines('Gần bên Chúa càng hơn,', 'nguyện theo Chúa không rời.'),
      lines('Lòng con khao khát được tôn thờ Ngài,', 'để lắng nghe Cha gọi con là bạn.'),
      null,
    ])
  })

  it('Chỉ lời: slide tựa đề hiện 2 dòng như lời; trang home và slide không chữ thì ẩn', () => {
    const { lyrics, shown } = setup()
    lyrics.setMode('lyrics')
    lyrics.pushSlide(LAPTOP, slide('Biệt Thánh Ca:\rDuy Nhất Giê-xu', 1))
    lyrics.pushSlide(LAPTOP, slide('CHƯƠNG TRÌNH THỜ PHƯỢNG CHÚA\rTHỜI ĐIỂM CỦA CHÚA\rGiảng luận: Mục sư', 1))
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa', 2))
    lyrics.pushSlide(LAPTOP, slide('', 3, true))
    expect(shown).toEqual([lines('Biệt Thánh Ca:', 'Duy Nhất Giê-xu'), null, lines('Chúc Tôn Chúa'), null])
  })

  it('Slide góc / Cả slide: vẽ ảnh slide mới nhất, ảnh mới thì đổi version', () => {
    const { lyrics, shown } = setup()
    lyrics.setMode('full')
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa', 2))
    expect(shown).toEqual([])
    lyrics.pushImage(JPEG, 2)
    lyrics.setMode('corner')
    lyrics.pushSlide(LAPTOP, slide('Lời tiếp theo', 3))
    lyrics.pushImage(JPEG, 3)
    expect(shown).toEqual([
      { kind: 'slide', size: 'full', version: 1 },
      { kind: 'slide', size: 'corner', version: 1 },
      { kind: 'slide', size: 'corner', version: 2 },
    ])
    expect(lyrics.imageData()).toEqual(JPEG)
  })

  it('đổi slide mà ảnh mới không tới: giữ ảnh cũ 1,5 giây rồi ẩn (không hiện sai slide mãi)', () => {
    const { lyrics, advance } = setup()
    lyrics.setMode('full')
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa', 2))
    lyrics.pushImage(JPEG, 2)
    lyrics.pushSlide(LAPTOP, slide('Lời tiếp theo', 3))
    expect(lyrics.getState().display).toEqual({ kind: 'slide', size: 'full', version: 1 })
    advance(IMAGE_GRACE_MS + 1)
    lyrics.setMode('full')
    expect(lyrics.getState().display).toBeNull()
  })

  it('thoát trình chiếu: ẩn và bỏ ảnh cũ', () => {
    const { lyrics } = setup()
    lyrics.setMode('full')
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa'))
    lyrics.pushImage(JPEG, 2)
    lyrics.pushSlide(LAPTOP, slide('', null))
    expect(lyrics.getState()).toMatchObject({ display: null, slide: null })
    expect(lyrics.imageData()).toBeNull()
  })

  it('gửi lại cùng slide (báo vẫn còn nối) thì không báo lại', () => {
    const { lyrics, shown } = setup()
    lyrics.setMode('lyrics')
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa'))
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa'))
    expect(shown).toHaveLength(1)
  })

  it('laptop im quá 15 giây thì tự ẩn; gửi lại thì hiện tiếp', () => {
    const { lyrics, shown, advance } = setup()
    lyrics.setMode('lyrics')
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa'))
    advance(SENDER_TIMEOUT_MS + 1)
    lyrics.sweep()
    expect(lyrics.getState()).toMatchObject({ display: null, slide: null, sender: { online: false } })
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa'))
    expect(shown).toEqual([lines('Chúc Tôn Chúa'), null, lines('Chúc Tôn Chúa')])
  })
})
