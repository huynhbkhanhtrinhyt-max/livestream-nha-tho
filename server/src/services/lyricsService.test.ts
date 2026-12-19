import { describe, expect, it } from 'vitest'
import type { OverlayDisplay } from '../../../shared/protocol'
import type { FreeshowSlideInfo } from './freeshow/freeshowService'
import { createLyricsService, IMAGE_GRACE_MS, SENDER_TIMEOUT_MS } from './lyricsService'
import { createProjectorStore, type StoredProjectors } from './projectors/projectorStore'

function setup() {
  let clock = 1_000_000
  const saved: StoredProjectors[] = []
  const frames: string[] = []
  const lyrics = createLyricsService({
    now: () => clock,
    store: createProjectorStore({ save: (data) => saved.push(data) }),
    setFrames: (host, on) => frames.push(`${host}:${on}`),
  })
  const shown: Array<OverlayDisplay | null> = []
  lyrics.onDisplay((display) => shown.push(display))
  return { lyrics, shown, saved, frames, advance: (ms: number) => (clock += ms) }
}

const LAPTOP = 'Laptop trình chiếu (MAY-CHIEU)'
const PPT = `ppt:${LAPTOP}`
const HOST = '192.168.1.23'
const FS = `freeshow:${HOST}`
const slide = (text: string, index: number | null = 2, graphic = false) => ({ text, index, total: index ? 8 : null, graphic })
const lines = (...l: string[]): OverlayDisplay => ({ kind: 'lyrics', lines: l })
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0])
const fsSlide = (text: string, index: number | null, extra: Partial<FreeshowSlideInfo> = {}): FreeshowSlideInfo => ({
  text,
  index,
  total: index ? 12 : null,
  showName: 'Chúa đến',
  category: 'song',
  group: 'verse',
  isFirst: index === 1,
  hasBackground: false,
  temp: false,
  ...extra,
})

describe('lyricsService: 1 laptop PowerPoint', () => {
  it('máy đầu tiên nối được tự chọn lên hình; mặc định Tắt nên chưa vẽ gì', () => {
    const { lyrics, shown } = setup()
    lyrics.pushSlide(LAPTOP, slide('Gần bên Chúa càng hơn,\rnguyện theo Chúa không rời.'))
    expect(shown).toEqual([])
    const state = lyrics.getState()
    expect(state.activeId).toBe(PPT)
    expect(state.projectors[0]).toMatchObject({ id: PPT, app: 'powerpoint', online: true, settings: { mode: 'off' } })
    expect(state.projectors[0].slide).toMatchObject({ index: 2, kind: 'lyrics', hidden: false })
  })

  it('Lời tự động: tựa đề → bảng tựa đề, lời → 2 dòng, trang home / slide khác → ẩn', () => {
    const { lyrics, shown } = setup()
    lyrics.pushSlide(LAPTOP, slide('Thánh ca 547:\rChúc Tôn Chúa', 1))
    lyrics.updateSettings(PPT, { mode: 'lyrics' })
    lyrics.pushSlide(LAPTOP, slide('Đời con hôm nay\rdâng lên Chúa Thánh.\rDuy danh Cha\rcon vẫn khát khao.', 2))
    lyrics.pushSlide(LAPTOP, slide('CHƯƠNG TRÌNH THỜ PHƯỢNG CHÚA\rGiảng luận: Mục sư', 3))
    lyrics.pushSlide(LAPTOP, slide('', 4, true))
    expect(shown).toEqual([
      { kind: 'title', title: 'Chúc Tôn Chúa', subtitle: 'Thánh ca 547' },
      lines('Đời con hôm nay dâng lên Chúa Thánh.', 'Duy danh Cha con vẫn khát khao.'),
      null,
    ])
  })

  it('Ẩn slide này: ẩn ngay, chữ y hệt lặp lại cũng ẩn; hiện lại được', () => {
    const { lyrics, shown } = setup()
    lyrics.pushSlide(LAPTOP, slide('Lòng con khiêm cung trước Chúa, ngợi khen Chúa.', 2))
    lyrics.updateSettings(PPT, { mode: 'lyrics' })
    lyrics.setHidden(true)
    lyrics.pushSlide(LAPTOP, slide('Gần bên Chúa càng hơn,', 3))
    lyrics.pushSlide(LAPTOP, slide('Lòng con khiêm cung trước Chúa, ngợi khen Chúa.', 5))
    expect(lyrics.getState().projectors[0].slide?.hidden).toBe(true)
    lyrics.setHidden(false)
    expect(shown.at(-1)).toEqual(lines('Lòng con khiêm cung trước Chúa, ngợi khen Chúa.'))
  })

  it('Cửa sổ nhỏ / Toàn màn hình: vẽ ảnh slide kèm vị trí, cỡ, xoá nền xanh; ảnh mới thì đổi version', () => {
    const { lyrics, shown } = setup()
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa', 2))
    lyrics.updateSettings(PPT, { mode: 'full' })
    expect(shown).toEqual([])
    lyrics.pushImage(LAPTOP, JPEG, 2)
    lyrics.updateSettings(PPT, { mode: 'window', corner: 'bottom-left', size: 'small', chroma: true })
    expect(shown).toEqual([
      { kind: 'slide', size: 'full', corner: 'top-right', scale: 'medium', chroma: false, version: 1 },
      { kind: 'slide', size: 'window', corner: 'bottom-left', scale: 'small', chroma: true, version: 1 },
    ])
    expect(lyrics.imageData()).toEqual(JPEG)
  })

  it('đổi slide mà ảnh mới không tới: giữ ảnh cũ 3 giây rồi ẩn', () => {
    const { lyrics, advance } = setup()
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa', 2))
    lyrics.updateSettings(PPT, { mode: 'full' })
    lyrics.pushImage(LAPTOP, JPEG, 2)
    lyrics.pushSlide(LAPTOP, slide('Lời tiếp theo', 3))
    expect(lyrics.getState().display).toMatchObject({ kind: 'slide', version: 1 })
    advance(IMAGE_GRACE_MS + 1)
    lyrics.updateSettings(PPT, { mode: 'full' })
    expect(lyrics.getState().display).toBeNull()
  })

  it('laptop im quá 15 giây thì tự ẩn; gửi lại thì hiện tiếp', () => {
    const { lyrics, shown, advance } = setup()
    lyrics.pushSlide(LAPTOP, slide('Gần bên Chúa càng hơn,'))
    lyrics.updateSettings(PPT, { mode: 'lyrics' })
    advance(SENDER_TIMEOUT_MS + 1)
    lyrics.sweep()
    expect(lyrics.getState().projectors[0]).toMatchObject({ online: false, slide: null })
    lyrics.pushSlide(LAPTOP, slide('Gần bên Chúa càng hơn,'))
    expect(shown).toEqual([lines('Gần bên Chúa càng hơn,'), null, lines('Gần bên Chúa càng hơn,')])
  })
})

describe('lyricsService: nhiều máy + FreeShow', () => {
  it('chuyển máy lên hình: mỗi máy giữ cách hiện riêng', () => {
    const { lyrics, shown, saved } = setup()
    lyrics.pushSlide(LAPTOP, slide('Chúc Tôn Chúa', 2))
    lyrics.updateSettings(PPT, { mode: 'off' })
    lyrics.freeshowHost(HOST, 'LAPTOP-LOI', 'online')
    lyrics.freeshowSlide(HOST, fsSlide('CHÚA ĐẾN\nTrình Bày: Ngọc Trinh', 1))
    lyrics.updateSettings(FS, { mode: 'lyrics' })
    expect(shown).toEqual([])
    lyrics.select(FS)
    lyrics.freeshowSlide(HOST, fsSlide('Giê-xu đã đến Chúa đến tìm tôi\nDẫn đưa đường tôi trở về', 2))
    lyrics.select(PPT)
    expect(shown).toEqual([
      { kind: 'title', title: 'CHÚA ĐẾN', subtitle: 'Trình Bày: Ngọc Trinh' },
      lines('Giê-xu đã đến Chúa đến tìm tôi', 'Dẫn đưa đường tôi trở về'),
      null,
    ])
    expect(saved.at(-1)).toMatchObject({ activeId: PPT, settings: { [FS]: { mode: 'lyrics' }, [PPT]: { mode: 'off' } } })
  })

  it('FreeShow chế độ ảnh: bật nhận ảnh khung hình, mỗi lần đổi slide lấy ảnh mới (không chỉ slide đầu)', () => {
    const { lyrics, frames, advance } = setup()
    lyrics.freeshowHost(HOST, 'LAPTOP-LOI', 'online')
    lyrics.freeshowSlide(HOST, fsSlide('Lời 1', 2))
    lyrics.updateSettings(FS, { mode: 'window' })
    expect(frames).toEqual([`${HOST}:true`])
    expect(lyrics.getState().display).toBeNull()
    lyrics.freeshowFrame(HOST, JPEG)
    expect(lyrics.getState().display).toMatchObject({ kind: 'slide', size: 'window', version: 1 })
    // Slide kế: ảnh cũ giữ tạm, ảnh mới tới sau ~1 giây (chuyển slide xong) thì thay ngay.
    lyrics.freeshowSlide(HOST, fsSlide('Lời 2', 3))
    advance(1_200)
    lyrics.updateSettings(FS, { mode: 'window' })
    expect(lyrics.getState().display).toMatchObject({ version: 1 })
    lyrics.freeshowFrame(HOST, JPEG)
    expect(lyrics.getState().display).toMatchObject({ kind: 'slide', version: 2 })
    lyrics.updateSettings(FS, { mode: 'lyrics' })
    expect(frames).toEqual([`${HOST}:true`, `${HOST}:false`])
  })

  it('FreeShow khoá Stage: coi như chưa nối, có lời nhắn, không tự chọn lên hình; gỡ được', () => {
    const { lyrics } = setup()
    lyrics.freeshowHost(HOST, 'LAPTOP-LOI', 'locked')
    expect(lyrics.getState()).toMatchObject({ activeId: null, projectors: [{ online: false, problem: expect.stringMatching(/Stage/) }] })
    expect(lyrics.remove(FS)).toMatchObject({ activeId: null, projectors: [] })
  })

  it('đang nối thì không gỡ được', () => {
    const { lyrics } = setup()
    lyrics.freeshowHost(HOST, 'LAPTOP-LOI', 'online')
    expect(() => lyrics.remove(FS)).toThrow(/đang nối/)
  })

  it('từ 2 máy trở lên: máy nối sau không tự giành lên hình', () => {
    const { lyrics } = setup()
    lyrics.freeshowHost(HOST, 'LAPTOP-LOI', 'online')
    lyrics.select(null)
    lyrics.pushSlide(LAPTOP, slide('Gần bên Chúa càng hơn,'))
    expect(lyrics.getState().activeId).toBeNull()
  })

  it('máy lên hình đã tắt, máy khác nối vào (máy duy nhất đang nối) thì tự lên hình', () => {
    const { lyrics } = setup()
    lyrics.freeshowHost(HOST, 'LAPTOP-LOI', 'online')
    expect(lyrics.getState().activeId).toBe(FS)
    lyrics.freeshowHost(HOST, 'LAPTOP-LOI', 'offline')
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    expect(lyrics.getState().activeId).toBe('freeshow:127.0.0.1')
  })

  it('máy lên hình còn nối thì máy khác nối vào không giành', () => {
    const { lyrics } = setup()
    lyrics.freeshowHost(HOST, 'LAPTOP-LOI', 'online')
    lyrics.freeshowHost('127.0.0.1', 'Máy chính', 'online')
    expect(lyrics.getState().activeId).toBe(FS)
  })

  it('ẩn được slide chỉ có ảnh (không chữ)', () => {
    const { lyrics } = setup()
    lyrics.pushSlide(LAPTOP, slide('', 4))
    expect(lyrics.setHidden(true).projectors[0].slide?.hidden).toBe(true)
  })

  it('chọn máy không có trong bảng → lỗi dễ hiểu', () => {
    const { lyrics } = setup()
    expect(() => lyrics.select('ppt:khong-co')).toThrow(/Không thấy máy/)
    expect(() => lyrics.setHidden(true)).toThrow(/chưa chiếu slide/)
  })
})
