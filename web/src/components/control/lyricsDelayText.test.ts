import { describe, expect, it } from 'vitest'
import { describeLyricsDelay } from './lyricsDelayText'

const base = { state: 'slow', machine: 'LAPTOP-LOI', cause: 'wifi', camera: null } as const
const camera = { id: 'dt1', name: 'Điện thoại 1', quality: '2160', reduceTo: '1080' } as const

describe('describeLyricsDelay', () => {
  it('điện thoại gửi 4K: nói rõ máy nào + nút giảm', () => {
    expect(describeLyricsDelay({ ...base, cause: 'camera', camera })).toEqual({
      tone: 'weak',
      title: 'Lời bài hát đang về chậm.',
      reason: 'Có thể do Điện thoại 1 đang gửi 4K, chiếm nhiều wifi.',
      action: 'Giảm Điện thoại 1 xuống 1080p',
    })
  })

  it('wifi yếu / máy chính bận: chỉ có việc cần làm, không có nút', () => {
    expect(describeLyricsDelay(base)).toMatchObject({ tone: 'weak', action: null })
    expect(describeLyricsDelay(base).reason).toContain('cắm dây mạng')
    expect(describeLyricsDelay({ ...base, cause: 'main-pc' }).reason).toContain('máy chính')
  })

  it('rớt liên tục và mất hẳn: nêu tên máy', () => {
    expect(describeLyricsDelay({ ...base, state: 'unstable' }).title).toContain('LAPTOP-LOI')
    expect(describeLyricsDelay({ ...base, state: 'lost' })).toMatchObject({ tone: 'lost', action: null })
  })
})
