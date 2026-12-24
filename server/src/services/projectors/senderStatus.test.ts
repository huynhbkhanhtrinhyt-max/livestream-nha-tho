import { describe, expect, it } from 'vitest'
import { createLyricsService } from '../lyricsService'
import { senderStatus } from './senderStatus'

const NAME = 'Laptop trình chiếu (MAY-2)'
const slide = { text: 'Đêm thánh vô cùng\nGiây phút tưng bừng', index: 2, total: 9, graphic: false }

describe('senderStatus', () => {
  it('đi theo lựa chọn của người vận hành', () => {
    const lyrics = createLyricsService()
    lyrics.pushSlide(NAME, slide)
    const id = `ppt:${NAME}`
    lyrics.select(id)
    lyrics.updateSettings(id, { mode: 'lyrics' })
    expect(senderStatus(lyrics.getState(), NAME)).toEqual({ use: 'lyrics', showing: true })
    lyrics.updateSettings(id, { mode: 'off' })
    expect(senderStatus(lyrics.getState(), NAME)).toEqual({ use: 'off', showing: false })
    lyrics.updateSettings(id, { mode: 'full' })
    // Chưa nhận được ảnh slide nào nên chưa có gì lên hình.
    expect(senderStatus(lyrics.getState(), NAME)).toEqual({ use: 'full', showing: false })
    lyrics.select(null)
    expect(senderStatus(lyrics.getState(), NAME)).toEqual({ use: 'none', showing: false })
    lyrics.stop()
  })

  it('đang lên hình là máy khác, hoặc nhận slide qua dây HDMI', () => {
    const lyrics = createLyricsService()
    lyrics.pushSlide(NAME, slide)
    lyrics.pushSlide('Laptop khác', slide)
    lyrics.select('ppt:Laptop khác')
    expect(senderStatus(lyrics.getState(), NAME).use).toBe('none')
    expect(senderStatus({ ...lyrics.getState(), source: 'hdmi' }, 'Laptop khác').use).toBe('hdmi')
    lyrics.stop()
  })
})
