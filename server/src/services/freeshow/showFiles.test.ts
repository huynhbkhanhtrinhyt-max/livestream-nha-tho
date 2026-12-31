import { describe, expect, it, vi } from 'vitest'
import { createOwnShow } from './ownShow'
import { createShowFiles, readShowFile } from './showFiles'
import { boxAlign, boxStyle, lineAlign, safeColor, textStyle } from './showStyle'

const item = (value: string, extra = {}) => ({ type: 'text', style: 'top:88px;left:50px;height:904px;width:1820px;', align: '', lines: [{ align: 'text-align: left;', text: [{ value, style: "font-family:'SVN-Anastasia';font-size:132px;" }] }], ...extra })
const song = (id: string, name: string, extra = {}) =>
  JSON.stringify([
    id,
    {
      name,
      category: 'song',
      settings: { activeLayout: 'L1' },
      timestamps: { used: 5 },
      slides: {
        a: { group: 'Verse', globalGroup: 'verse', children: ['a2'], items: [item('Đêm nay'), { type: 'clock', style: '' }] },
        a2: { items: [item('Mừng đón')] },
        b: { group: 'Chorus', settings: { color: '#123456' }, items: [item('Giê-xu đã đến')] },
      },
      layouts: { L1: { slides: [{ id: 'a' }, { id: 'b', background: 'm1' }, { id: 'a', children: { a2: { background: 'm2' } } }] } },
      media: { m1: { path: 'C:\\Nen\\sao.mp4' }, m2: { path: 'C:\\Nen\\cay.jpg', loop: false } },
      ...extra,
    },
  ])

describe('đọc file bài hát FreeShow (Daniel chốt 29/12)', () => {
  it('đúng thứ tự chiếu (cha rồi con), nền giữ tới khi có nền khác, bỏ thứ chỉ FreeShow vẽ được', () => {
    const { show } = readShowFile(song('s1', 'Chúa đến'), 'ten file')
    expect(show).toMatchObject({ id: 's1', name: 'Chúa đến' })
    expect(show.slides.map(({ info }) => info.text)).toEqual(['Đêm nay', 'Mừng đón', 'Giê-xu đã đến', 'Đêm nay', 'Mừng đón'])
    expect(show.slides.map(({ background }) => background?.path ?? null)).toEqual([null, null, 'C:\\Nen\\sao.mp4', 'C:\\Nen\\sao.mp4', 'C:\\Nen\\cay.jpg'])
    expect(show.slides[4].background).toMatchObject({ kind: 'image', loop: false })
    expect(show.slides[0].items).toHaveLength(1)
    expect(show.slides[0].items[0]).toMatchObject({ align: 'center', style: { top: '88px', width: '1820px' }, lines: [{ align: 'left', text: [{ value: 'Đêm nay', style: { fontSize: '132px', fontFamily: "'SVN-Anastasia'" } }] }] })
    expect(show.slides[2].color).toBe('#123456')
    expect(show.slides[2].info).toMatchObject({ showName: 'Chúa đến', index: 3, total: 5, group: 'Chorus' })
  })

  it('kiểu chữ: chỉ nhận thuộc tính đã biết, bỏ giá trị có đường dẫn', () => {
    expect(textStyle('font-size: 100px;;color:#fff;position:fixed;behavior:x')).toEqual({ fontSize: '100px', color: '#fff' })
    expect(textStyle('-webkit-text-stroke-width:15px')).toEqual({ WebkitTextStrokeWidth: '15px' })
    expect(boxStyle('top:1px;background-color:url(http://la.vn)')).toEqual({ top: '1px' })
    expect([lineAlign(';;;;'), lineAlign('text-align: right;'), boxAlign('align-items: flex-start;')]).toEqual(['center', 'right', 'flex-start'])
    expect([safeColor('#000'), safeColor('url(x)'), safeColor('')]).toEqual(['#000', null, null])
  })

  it('file hỏng và bài riêng tư thì bỏ qua; file không đổi thì không đọc lại; tìm theo tên + số slide', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const read = vi.fn(async (file: string) => ({ a: song('s1', 'Chúa đến'), b: 'hỏng', c: song('s3', 'Riêng', { private: true }) })[file] ?? '')
    const shows = createShowFiles(async () => ['a', 'b', 'c'].map((path) => ({ path, name: path, stamp: '1' })), read)
    const onRead = vi.fn()
    expect((await shows.all(onRead)).map(({ show }) => show.name)).toEqual(['Chúa đến'])
    expect(onRead).toHaveBeenLastCalledWith(3, 3)
    onRead.mockClear()
    await shows.all(onRead)
    expect(read).toHaveBeenCalledTimes(3)
    expect(onRead).not.toHaveBeenCalled() // không báo tiến độ khi chẳng đọc gì (lỗi nhấp nháy 31/12)
    expect(shows.peek('Chúa đến', 5)?.id).toBe('s1')
    expect(shows.peek('Chúa đến', 9)).toBeNull()
  })
})

describe('tự chiếu bài FreeShow', () => {
  function setup() {
    const files: Record<string, string> = { a: song('s1', 'Chúa đến') }
    let stamp = '1'
    const onSlide = vi.fn()
    const gone = new Set<string>()
    const own = createOwnShow({ shows: createShowFiles(async () => [{ path: 'a', name: 'a', stamp }], async (file) => files[file]), onSlide, exists: (file) => !gone.has(file) })
    return { own, gone, onSlide, edit: (text: string) => ((files.a = text), (stamp += '1')), said: () => onSlide.mock.calls.at(-1)?.[0] }
  }

  it('chiếu, qua slide, hết bài thì đứng yên, dừng', async () => {
    const { own, said } = setup()
    await own.show('s1', 0)
    expect(said()).toMatchObject({ index: 1, total: 5, showing: true })
    own.step('previous')
    expect(said()).toMatchObject({ index: 1 })
    await own.show('s1', 5)
    own.step('next')
    expect(own.current()?.info.text).toBe('Mừng đón')
    own.stop()
    expect(said()).toBeNull()
    expect(own.active()).toBe(false)
    await expect(own.show('la', 1)).rejects.toThrow(/Không mở được bài/)
  })

  it('ảnh / video nền: nằm dưới chữ, slide có nền riêng thì nền đó thắng; tắt nền vẫn còn chữ', async () => {
    const { own, said } = setup()
    own.playMedia({ path: 'C:\\x.mp4', kind: 'video', loop: true })
    expect(said()).toMatchObject({ index: null, showing: true })
    await own.show('s1', 1)
    expect(own.current()?.background?.path).toBe('C:\\x.mp4')
    await own.show('s1', 3)
    expect(own.current()?.background?.path).toBe('C:\\Nen\\sao.mp4')
    await own.show('s1', 1)
    own.clearMedia()
    expect(own.current()).toMatchObject({ background: null, info: { text: 'Đêm nay' } })
  })

  it('bài có nền riêng vẫn đổi, tắt được nền; giữ tới hết bài, mở bài khác thì theo nền của bài đó', async () => {
    const { own } = setup()
    await own.show('s1', 3)
    expect(own.media()).toBe('C:\\Nen\\sao.mp4')
    own.playMedia({ path: 'C:\\x.mp4', kind: 'video', loop: true })
    expect(own.current()?.background?.path).toBe('C:\\x.mp4')
    await own.show('s1', 4)
    expect(own.media()).toBe('C:\\x.mp4')
    own.clearMedia()
    expect(own.current()?.background).toBeNull()
    own.stop()
    await own.show('s1', 3)
    expect(own.current()?.background?.path).toBe('C:\\Nen\\sao.mp4')
  })

  it('file nền ghi trong bài không còn: giữ nền đang chọn ở tab Media, không để màn hình đen', async () => {
    const { own, gone } = setup()
    gone.add('C:\\Nen\\sao.mp4')
    own.playMedia({ path: 'C:\\x.mp4', kind: 'video', loop: true })
    await own.show('s1', 3)
    expect(own.current()?.background?.path).toBe('C:\\x.mp4')
  })

  it('sửa bài trong FreeShow lúc đang chiếu: đổi theo bản mới, giữ chỗ', async () => {
    const { own, edit, said } = setup()
    await own.show('s1', 2)
    edit(song('s1', 'Chúa đến').replaceAll('Mừng đón', 'Mừng Chúa'))
    await own.refresh()
    expect(said()).toMatchObject({ index: 2, text: 'Mừng Chúa' })
  })

  it('bảng slide: bài đang chọn → đang chiếu → dùng gần nhất', async () => {
    const { own } = setup()
    expect(await own.load('')).toMatchObject({ showId: 's1', title: 'Chúa đến', shows: [{ id: 's1' }] })
    expect((await own.load('không có')).showId).toBe('s1')
  })
})
