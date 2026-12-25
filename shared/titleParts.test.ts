import { describe, expect, it } from 'vitest'
import { classifySlide, parseTitle, type SlideContext } from './slideKind'
import { isGroupName, isPersonName } from './titleParts'

const ppt: SlideContext = { app: 'powerpoint' }
const songSlide = (showName: string, isFirst = true): SlideContext => ({ app: 'freeshow', category: 'song', showName, isFirst })
const show = (text: string, ctx: SlideContext = ppt) => (classifySlide(text, ctx) === 'title' ? parseTitle(text, ctx) : classifySlide(text, ctx))

describe('3 slide bị lộn xộn trong 2 buổi lễ 24–25/12', () => {
  it('"Biệt Thánh Ca" không có dấu ":" vẫn là tựa đề, "Đơn ca" không dính vào tên bài', () => {
    expect(show('Biệt Thánh Ca\nGiê-xu Đấng Cứu Ân\nĐơn ca')).toEqual({ title: 'Giê-xu Đấng Cứu Ân', subtitle: 'Biệt Thánh Ca · Đơn ca' })
    expect(show('Biệt Thánh Ca\nNgài Đến\nĐơn Ca')).toEqual({ title: 'Ngài Đến', subtitle: 'Biệt Thánh Ca · Đơn Ca' })
    expect(show('Biệt Thánh Ca\rNgài Đến\rĐơn Ca', songSlide('Ngài đến'))).toEqual({ title: 'Ngài Đến', subtitle: 'Biệt Thánh Ca · Đơn Ca' })
  })

  it('"Đơn ca: Minh Quân": ca sĩ không bao giờ thành tên bài, gõ thứ tự nào cũng ra 1 kiểu', () => {
    const wanted = { title: 'Nguồn Cứu Ân Cho Nhân Loại', subtitle: 'Đơn ca: Minh Quân' }
    expect(show('Đơn ca: Minh Quân\nNguồn Cứu Ân Cho Nhân Loại')).toEqual(wanted)
    expect(show('Nguồn Cứu Ân Cho Nhân Loại\nĐơn ca: Minh Quân')).toEqual(wanted)
    expect(show('Nguồn Cứu Ân Cho Nhân Loại\nĐơn ca\nMinh Quân')).toEqual(wanted)
    expect(show('Đơn ca Minh Quân\nNguồn Cứu Ân Cho Nhân Loại')).toEqual(wanted)
  })
})

describe('từ khoá hình thức, ban, thể loại', () => {
  it('đơn ca nữ, song ca, tam ca, tứ ca, tốp ca, hợp ca, đại ban…', () => {
    for (const form of ['Đơn ca nữ', 'Song ca', 'Tam ca', 'Tứ ca nam', 'Tốp ca nam nữ', 'Hợp ca', 'Đồng ca', 'Hợp xướng', 'Lĩnh xướng']) {
      expect(show(`Biệt Thánh Ca\nĐêm Thánh Bình An\n${form}`)).toEqual({ title: 'Đêm Thánh Bình An', subtitle: `Biệt Thánh Ca · ${form}` })
    }
    expect(show('Vinh Hiển Thay\nĐại Ban')).toEqual({ title: 'Vinh Hiển Thay', subtitle: 'Đại Ban' })
    expect(show('Tốp ca: Ban Thanh Niên\nĐÊM HUY HOÀNG')).toEqual({ title: 'ĐÊM HUY HOÀNG', subtitle: 'Tốp ca: Ban Thanh Niên' })
    expect(show('Biệt Thánh Ca: Ban Thanh Niên\nĐêm Huy Hoàng')).toEqual({ title: 'Đêm Huy Hoàng', subtitle: 'Biệt Thánh Ca · Ban Thanh Niên' })
  })

  it('đủ 4 phần, dính chung 1 dòng, gõ IN HOA, viết tắt', () => {
    const full = { title: 'Giê-xu Đấng Cứu Ân', subtitle: 'Biệt Thánh Ca · Đơn ca: Anh Phúc Khang' }
    expect(show('Biệt Thánh Ca\nGiê-xu Đấng Cứu Ân\nĐơn ca: Anh Phúc Khang')).toEqual(full)
    expect(show('Biệt Thánh Ca - Đơn ca\nGiê-xu Đấng Cứu Ân\nAnh Phúc Khang')).toEqual(full)
    expect(show('Biệt Thánh Ca: Giê-xu Đấng Cứu Ân\nĐơn ca\nAnh Phúc Khang')).toEqual(full)
    expect(show('Ngài Đến (Đơn ca)')).toEqual({ title: 'Ngài Đến', subtitle: 'Đơn ca' })
    expect(show('BIỆT THÁNH CA\nNGÀI ĐẾN\nĐƠN CA: TRẦN LONG')).toEqual({ title: 'NGÀI ĐẾN', subtitle: 'Biệt Thánh Ca · Đơn Ca: Trần Long' })
    expect(show('BTC: Ngài Đến')).toEqual({ title: 'Ngài Đến', subtitle: 'Biệt Thánh Ca' })
    expect(show('TVCHH 16\nĐoàn Dân Giao Ước')).toEqual({ title: 'Đoàn Dân Giao Ước', subtitle: 'Tôn Vinh Chúa Hằng Hữu 16' })
    expect(show('Thánh Ca 547 Chúc Tôn Chúa')).toEqual({ title: 'Chúc Tôn Chúa', subtitle: 'Thánh Ca 547' })
  })
})

describe('dấu hiệu khác khi slide không có nhãn', () => {
  it('cỡ chữ to nhất là tên bài', () => {
    expect(show('Minh Quân\nNguồn Cứu Ân Cho Nhân Loại', { ...ppt, mainLine: 'Nguồn Cứu Ân Cho Nhân Loại' })).toEqual({
      title: 'Nguồn Cứu Ân Cho Nhân Loại',
      subtitle: 'Minh Quân',
    })
    expect(show('Hồng Ân\nMinh Quân', { ...ppt, mainLine: 'Hồng Ân' })).toEqual({ title: 'Hồng Ân', subtitle: 'Minh Quân' })
    expect(show('Rao Truyền\nDanh Yêu Thương\nBan Phụ Nữ', { ...ppt, mainLine: 'Rao Truyền\nDanh Yêu Thương' })).toEqual({
      title: 'Rao Truyền Danh Yêu Thương',
      subtitle: 'Ban Phụ Nữ',
    })
  })

  it('tên người Việt: có họ, có xưng hô, 2 người', () => {
    expect(show('Trần Long\nNgài Đến')).toEqual({ title: 'Ngài Đến', subtitle: 'Trần Long' })
    expect(show('Cô Thu Hà\nHuyền Diệu Đêm Thánh')).toEqual({ title: 'Huyền Diệu Đêm Thánh', subtitle: 'Cô Thu Hà' })
    expect(show('Thanh Hải - Ngọc Trinh\nYêu Là Khi')).toEqual({ title: 'Yêu Là Khi', subtitle: 'Thanh Hải - Ngọc Trinh' })
  })

  it('FreeShow: slide chỉ ghi người hát thì tên bài lấy ở tên show; show là tên buổi lễ thì không lấy', () => {
    expect(show('Đơn ca\nMinh Quân', songSlide('Nguồn Cứu Ân'))).toEqual({ title: 'Nguồn Cứu Ân', subtitle: 'Đơn ca: Minh Quân' })
    expect(show('Đơn ca: Minh Quân', songSlide('CTTG 16-12'))).toEqual({ title: 'Minh Quân', subtitle: 'Đơn ca' })
  })

  it('phân biệt tên người / ban với chữ trong tên bài', () => {
    for (const name of ['Minh Quân', 'Phúc Khang', 'Trần Long', 'Đinh Thanh Hải', 'Y Hanh', 'Ms Lê Quang Minh', 'NGỌC TRINH', 'Quốc Huy & Cô Lan Anh']) {
      expect(isPersonName(name), name).toBe(true)
    }
    for (const title of ['Ngài Đến', 'Chúa Đến', 'Yêu Là Khi', 'Đêm Huy Hoàng', 'Ánh Sao Soi Lối', 'Cao Cả Thay', 'Bình An', 'Vinh Quang', 'Đoàn Dân Giao Ước', 'Tin']) {
      expect(isPersonName(title), title).toBe(false)
    }
    expect(isGroupName('Ban Trung Tráng Niên')).toBe(true)
    expect(isGroupName('Bạn Hữu Ta Ơi')).toBe(false)
  })
})

describe('lời bài hát không bị nhầm thành tựa đề', () => {
  it('lời có chữ giống nhãn, giống tên người', () => {
    const body = songSlide('Chúa đến', false)
    expect(classifySlide('Thánh ca vang lên khắp đất trời,\nmuôn dân mừng vui.', ppt)).toBe('lyrics')
    expect(classifySlide('Hợp ca cùng thiên sứ\nhát mừng Chúa giáng sinh', body)).toBe('lyrics')
    expect(classifySlide('Anh em ơi hãy đến\nthờ lạy Chúa Hài Nhi', ppt)).toBe('lyrics')
    expect(classifySlide('Mùa Đông năm ấy\nBê-lem lạnh giá', ppt)).toBe('lyrics')
    expect(classifySlide('Bình An\nBình An Cho Người', body)).toBe('lyrics')
    expect(classifySlide('Đời con hôm nay\rdâng lên Chúa Thánh.\rDuy danh Cha\rcon vẫn khát khao.', ppt)).toBe('lyrics')
  })
})
