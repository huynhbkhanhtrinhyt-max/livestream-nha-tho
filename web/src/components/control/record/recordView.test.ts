import { describe, expect, it } from 'vitest'
import { diskNote, spokenDuration } from './recordView'

describe('spokenDuration', () => {
  it('đọc thời lượng bằng lời', () => {
    expect(spokenDuration(30_000)).toBe('dưới 1 phút')
    expect(spokenDuration(5 * 60_000)).toBe('5 phút')
    expect(spokenDuration(120 * 60_000)).toBe('2 giờ')
    expect(spokenDuration(75 * 60_000)).toBe('1 giờ 15 phút')
  })
})

describe('diskNote', () => {
  it('chưa biết thì không hiện', () => expect(diskNote(null)).toBeNull())
  it('còn nhiều: chữ xám', () => expect(diskNote(420)).toEqual({ tone: 'off', text: 'Ổ đĩa còn ghi được khoảng 7 giờ' }))
  it('dưới 30 phút: vàng', () => expect(diskNote(20)?.tone).toBe('warn'))
  it('dưới 15 phút: đỏ, chỉ việc cần làm', () => {
    const note = diskNote(10)
    expect(note?.tone).toBe('live')
    expect(note?.text).toContain('DỪNG GHI')
  })
})
