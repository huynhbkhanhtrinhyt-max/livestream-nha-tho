import { describe, expect, it } from 'vitest'
import { tvIdSchema } from './protocol'
import { TV_LIST, toTvId } from './tvList'

describe('toTvId', () => {
  it('bỏ dấu tiếng Việt và chữ đ', () => {
    expect(toTvId('Phòng Thiếu Nhi')).toBe('phong-thieu-nhi')
    expect(toTvId('Đại sảnh')).toBe('dai-sanh')
  })

  it('trả về "khac" khi tên không còn ký tự hợp lệ', () => {
    expect(toTvId('!!!')).toBe('khac')
  })

  it('kết quả luôn hợp lệ theo tvIdSchema', () => {
    for (const name of ['Tầng 5 bên trái', 'x'.repeat(80), 'Ngoài trời']) {
      expect(tvIdSchema.safeParse(toTvId(name)).success).toBe(true)
    }
  })

  it('id trong TV_LIST hợp lệ', () => {
    for (const tv of TV_LIST) expect(tvIdSchema.safeParse(tv.id).success).toBe(true)
  })
})
