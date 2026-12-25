import { describe, expect, it } from 'vitest'
import { classifySlide, parseTitle, type SlideContext } from './slideKind'

// Chữ mô phỏng theo slide thật của hội thánh (FreeShow + PowerPoint).
const song = (isFirst = false): SlideContext => ({ app: 'freeshow', category: 'song', showName: 'Chúa đến', isFirst })
const presentation: SlideContext = { app: 'freeshow', category: 'presentation', showName: 'CTTG 16-12' }
const ppt: SlideContext = { app: 'powerpoint' }

describe('classifySlide: tựa đề bài hát', () => {
  it('có dòng "Trình bày:" (viết hoa thường kiểu gì cũng nhận)', () => {
    expect(classifySlide('CHÚA ĐẾN\nTrình Bày: Ngọc Trinh', song(true))).toBe('title')
    expect(classifySlide('Ngài Đến\nTrình Bày: Phước Trung', presentation)).toBe('title')
    expect(classifySlide('Biệt Thánh Ca:\rDuy Nhất Giê-xu', ppt)).toBe('title')
    expect(classifySlide('Liên Khúc:\nMừng Chúa Vào Đời', song(true))).toBe('title')
  })

  it('tựa đề thánh ca có số bài (PowerPoint của hội thánh)', () => {
    expect(classifySlide('Thánh ca 547:\rChúc Tôn Chúa', ppt)).toBe('title')
    expect(classifySlide('Tôn Vinh Chúa Hằng Hữu 16:\rĐoàn Dân Giao Ước', ppt)).toBe('title')
    expect(classifySlide('Biệt thánh ca:\rRao Truyền\rDanh Yêu Thương', ppt)).toBe('title')
    expect(parseTitle('Thánh ca 547:\rChúc Tôn Chúa')).toEqual({ title: 'Chúc Tôn Chúa', subtitle: 'Thánh ca 547' })
    expect(parseTitle('Biệt thánh ca:\rRao Truyền\rDanh Yêu Thương')).toEqual({
      title: 'Rao Truyền Danh Yêu Thương',
      subtitle: 'Biệt thánh ca',
    })
  })

  it('slide đầu của bài hát FreeShow, 2 dòng ngắn không dấu câu', () => {
    expect(classifySlide('Yêu Là Khi\nThanh Hải - Ngọc Trinh', song(true))).toBe('title')
    expect(classifySlide('Lìa ngôi cao sang,\nThiên Chúa xuống nơi trần gian,', song(true))).toBe('lyrics')
  })

  it('tên bài IN HOA ngắn', () => {
    expect(classifySlide('DUY NHẤT GIÊ-XU', ppt)).toBe('title')
  })
})

describe('classifySlide: lời bài hát', () => {
  it('slide lời 1–4 dòng', () => {
    expect(classifySlide('1. Đêm nay giáng sinh đã về, lòng tôi hân hoan hát ca.\nMừng đón cứu Chúa.', song())).toBe('lyrics')
    expect(classifySlide('Gần bên Chúa càng hơn,\rnguyện theo Chúa không rời.', ppt)).toBe('lyrics')
    expect(classifySlide('Chúa Ơi Con Tin\nThật Chúa Ơi Con Tin\nChúa Ơi Con Tin\nThật Chúa Ơi...Con tin!', song())).toBe('lyrics')
  })

  it('lời 1 dòng ngắn trong show bài hát vẫn là lời', () => {
    expect(classifySlide('Ha-lê-lu-gia!', song())).toBe('lyrics')
  })
})

describe('classifySlide: trang home và slide khác (ẩn)', () => {
  it('bìa chương trình: chữ kiểu chương trình hoặc ảnh lớn (PowerPoint)', () => {
    expect(
      classifySlide('Dẫn Chương Trình: Đinh Thanh Hải\nChia Sẻ Niềm Tin: Mục Sư Trần Ngọc Ánh\nĐấng Cứu Thế', presentation),
    ).toBe('home')
    expect(classifySlide('GIAO LƯU\nCHỦ ĐỀ: ĐẤNG CỨU THẾ GIÁNG SINH', song(true))).toBe('home')
    expect(classifySlide('', { app: 'powerpoint', graphic: true })).toBe('home')
    expect(classifySlide('Bản chân kẻ rao truyền Tin Lành\rDiễn giả: MS Nguyễn Văn A', ppt)).toBe('home')
  })

  it('câu hỏi giao lưu, đáp án', () => {
    expect(classifySlide('CÂU 1. Ai được báo tin trước?\n\nA. Người đánh cá\nB. Người chăn chiên', song())).toBe('other')
    expect(classifySlide('Đáp án: B. Người chăn chiên', song())).toBe('other')
  })

  it('1 dòng rất ngắn không phải tên mục thì ẩn', () => {
    expect(classifySlide('Welcome!', presentation)).toBe('other')
    expect(classifySlide('hết', ppt)).toBe('other')
  })

  it('chữ tạm FreeShow, slide trống', () => {
    expect(classifySlide('Giăng 3:16 Vì Đức Chúa Trời yêu thương thế gian', { app: 'freeshow', temp: true })).toBe('other')
    expect(classifySlide(' \n ', song())).toBe('empty')
  })
})

describe('lời bài hát có chữ giống bìa chương trình (sửa 24/12)', () => {
  it('giữa bài hát thì vẫn là lời; slide đầu bài và slide ngoài bài hát thì vẫn là bìa', () => {
    const text = 'Chương trình cứu rỗi Cha đã định\nBan Con Một xuống thế gian.'
    expect(classifySlide(text, song(false))).toBe('lyrics')
    expect(classifySlide('Xin Mục sư dắt dìu bầy chiên,\nđi trong ơn Chúa.', song(false))).toBe('lyrics')
    expect(classifySlide(text, song(true))).toBe('home')
    expect(classifySlide(text, presentation)).toBe('home')
  })
})

describe('mục chương trình: hiện dải tên mục (Daniel chốt 23/12)', () => {
  const show = (text: string, ctx: SlideContext = presentation) => (classifySlide(text, ctx) === 'title' ? parseTitle(text) : classifySlide(text, ctx))

  it('mục không phải bài hát: tên mục + phần còn lại ở dòng phụ', () => {
    expect(show('Cầu Nguyện')).toEqual({ title: 'Cầu Nguyện', subtitle: null })
    expect(show('Chào Mừng', ppt)).toEqual({ title: 'Chào Mừng', subtitle: null })
    expect(show('Cầu Nguyện Khai Lễ:\nMục Sư Chủ Lễ')).toEqual({ title: 'Cầu Nguyện Khai Lễ', subtitle: 'Mục Sư Chủ Lễ' })
    expect(show('6. Đọc Kinh Thánh: Giăng 1: 1-14\nCS Nguyễn Văn A')).toEqual({ title: 'Đọc Kinh Thánh', subtitle: 'Giăng 1: 1-14 · CS Nguyễn Văn A' })
    expect(show('Lời Cảm Ơn & Thông Báo:')).toEqual({ title: 'Lời Cảm Ơn & Thông Báo', subtitle: null })
    expect(show('Giới Thiệu & Đọc Thư Chúc Mừng')).toEqual({ title: 'Giới Thiệu & Đọc Thư Chúc Mừng', subtitle: null })
    expect(show('Cầu Nguyện Chung - Hát Điệp Khúc Thánh Ca 71:\nHội chúng')).toEqual({ title: 'Cầu Nguyện Chung - Hát Điệp Khúc Thánh Ca 71', subtitle: 'Hội chúng' })
    expect(show('Cầu Nguyện chung, hát “Tôn Vinh Chân Thần”:')).toEqual({ title: 'Cầu Nguyện chung, hát “Tôn Vinh Chân Thần”', subtitle: null })
    expect(show('“BÀI CA CẢM TẠ”:\nMục Sư Chủ Lễ')).toEqual({ title: 'BÀI CA CẢM TẠ', subtitle: 'Mục Sư Chủ Lễ' })
    expect(show('CHÚC PHƯỚC\nMục Sư Chủ Lễ', song(true))).toEqual({ title: 'CHÚC PHƯỚC', subtitle: 'Mục Sư Chủ Lễ' })
  })

  it('bài hát, diễn văn ghi như tờ chương trình: tên bài + thể loại, người phụ trách', () => {
    expect(show('Thánh Ca 569: HA-LÊ-LU-GIA GIÊ-XU ĐẾN\nToàn Ban Hát Lễ')).toEqual({ title: 'HA-LÊ-LU-GIA GIÊ-XU ĐẾN', subtitle: 'Thánh Ca 569 · Toàn Ban Hát Lễ' })
    expect(show('Thánh Ca 53 & 54: PHƯỚC CHO NHÂN LOẠI')).toEqual({ title: 'PHƯỚC CHO NHÂN LOẠI', subtitle: 'Thánh Ca 53 & 54' })
    expect(show('Biệt Thánh Ca:\nĐêm Huy Hoàng\nNam Ban')).toEqual({ title: 'Đêm Huy Hoàng', subtitle: 'Biệt Thánh Ca · Nam Ban' })
    expect(show('Diễn Văn II: NGÔI LỜI Ở GIỮA CHÚNG TA\nCô Nguyễn Thị B')).toEqual({ title: 'NGÔI LỜI Ở GIỮA CHÚNG TA', subtitle: 'Diễn Văn II · Cô Nguyễn Thị B' })
    expect(show('Sứ Điệp Giáng Sinh: NGÔI LỜI\nMục Sư Chủ Lễ')).toEqual({ title: 'NGÔI LỜI', subtitle: 'Sứ Điệp Giáng Sinh · Mục Sư Chủ Lễ' })
    expect(show('Thi Ca\nLớp Sa-mu-ên', ppt)).toEqual({ title: 'Thi Ca', subtitle: 'Lớp Sa-mu-ên' })
    expect(show('Đêm Huy Hoàng', ppt)).toEqual({ title: 'Đêm Huy Hoàng', subtitle: null })
  })

  it('lời hát có chữ giống tên mục vẫn là lời', () => {
    expect(classifySlide('Cầu nguyện cùng Cha trong đêm vắng,\nlòng con bình an.', ppt)).toBe('lyrics')
    expect(classifySlide('Chúc Phước Cho Con', song())).toBe('lyrics')
    expect(classifySlide('Dâng hiến đời con cho Ngài', ppt)).toBe('lyrics')
  })
})

describe('classifySlide: chữ đọc từ hình HDMI (OCR hay mất dấu, 22/12)', () => {
  const hdmi: SlideContext = { app: 'powerpoint' }

  it('mất dấu vẫn nhận ra tựa đề, bìa chương trình, câu hỏi', () => {
    expect(classifySlide('Ánh Sao Soi Lối\nTrinh bay: Ban Hat Thanh Nien', hdmi)).toBe('title')
    expect(classifySlide('Biet thanh ca :\nAnh Sao Soi Loi', hdmi)).toBe('title')
    expect(parseTitle('Anh Sao Soi Loi\nTrinh bay : Ban Hat')).toEqual({ title: 'Anh Sao Soi Loi', subtitle: 'Trinh bay: Ban Hat' })
    expect(classifySlide('CHUONG TRINH MUNG CHUA GIANG SINH\nChu de: Anh Sang Cho Muon Dan', hdmi)).toBe('home')
    expect(classifySlide('Dien gia: Muc su Nguyen Van A', hdmi)).toBe('home')
    expect(classifySlide('Cau 1. Ai duoc bao tin truoc?\nA. Cac nha thong thai\nB. Nhung nguoi chan chien', hdmi)).toBe('other')
  })

  it('lời có chữ gần giống (diễn giải, mức sung) không bị coi là bìa; lời Kinh Thánh vẫn là lời', () => {
    expect(classifySlide('Người dạy dỗ, diễn giải lời Chúa,\nmức sung túc chẳng ham.', hdmi)).toBe('lyrics')
    expect(classifySlide('Lời Chúa là ngọn đèn cho chân tôi,\nÁnh sáng cho đường lối tôi.', hdmi)).toBe('lyrics')
  })
})

describe('parseTitle', () => {
  it('tên bài + dòng trình bày', () => {
    expect(parseTitle('CHÚA ĐẾN\nTrình Bày: Ngọc Trinh')).toEqual({ title: 'CHÚA ĐẾN', subtitle: 'Trình Bày: Ngọc Trinh' })
    expect(parseTitle('Biệt Thánh Ca:\rDuy Nhất Giê-xu')).toEqual({ title: 'Duy Nhất Giê-xu', subtitle: 'Biệt Thánh Ca' })
  })

  it('không có dòng đánh dấu: dòng 2 là dòng phụ', () => {
    expect(parseTitle('Yêu Là Khi\nThanh Hải - Ngọc Trinh')).toEqual({ title: 'Yêu Là Khi', subtitle: 'Thanh Hải - Ngọc Trinh' })
    expect(parseTitle('DUY NHẤT GIÊ-XU')).toEqual({ title: 'DUY NHẤT GIÊ-XU', subtitle: null })
  })

  it('chỉ có dòng "Trình bày" → dùng tên show', () => {
    expect(parseTitle('Trình bày: Ban hát', { showName: 'Mừng Chúa Ra Đời' })).toEqual({
      title: 'Mừng Chúa Ra Đời',
      subtitle: 'Trình bày: Ban hát',
    })
  })
})
