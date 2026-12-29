import { describe, expect, it } from 'vitest'
import type { MediaView } from '@shared/protocol'
import { addedMessage, clock, describeVideo, fileSize, shortName, unusedMedia } from './mediaText'

const video: MediaView = { id: 'm00001', name: 'Mở đầu.mp4', kind: 'video', loop: false, bytes: 1, seconds: 135, play: null, url: null }

describe('mediaText', () => {
  it('thời gian và cỡ file', () => {
    expect([0, 9, 135, 3725].map(clock)).toEqual(['0:00', '0:09', '2:15', '1:02:05'])
    expect([200_000, 340 * 1024 ** 2, 1.5 * 1024 ** 3].map(fileSize)).toEqual(['dưới 1 MB', '340 MB', '1,5 GB'])
  })

  it('mục Đã dùng: chỉ file chưa nằm trong cảnh', () => {
    const other = { ...video, id: 'm00002', name: 'Thông báo.jpg' }
    expect(unusedMedia([video, other], [{ name: 'Mở đầu.mp4' }])).toEqual([other])
    expect(unusedMedia([video, other], [], [other.id])).toEqual([video])
  })

  it('dòng dưới tên video: dài bao lâu, còn bao lâu, tạm dừng, đã hết', () => {
    expect(describeVideo(video, false, null)).toBe('Dài 2:15')
    expect(describeVideo({ ...video, play: { state: 'playing', leftMs: 80_000, totalMs: 135_000 } }, true, 80)).toBe('Còn 1:20')
    expect(describeVideo({ ...video, play: { state: 'paused', leftMs: 80_000, totalMs: 135_000 } }, true, 80)).toBe('Đang tạm dừng, còn 1:20')
    expect(describeVideo({ ...video, play: { state: 'ended', leftMs: 0, totalMs: 135_000 } }, true, 0)).toMatch(/hình cuối/)
  })

  it('tên file quá dài thì câu báo chỉ giữ đầu và đuôi', () => {
    expect(shortName('Mở đầu.mp4')).toBe('Mở đầu.mp4')
    expect(shortName('1798001645017_72021322167049895_g6489136571703194966_450.jpg')).toBe('1798001645017_7202…6_450.jpg')
  })

  it('câu báo sau khi thêm; video thì nhắc đang tắt tiếng; OBS từ chối thì chỉ cách thêm lại', () => {
    const photo = { ...video, name: 'Mở đầu.jpg', kind: 'image' as const }
    const added = { item: photo, scene: 'Scene', shown: false, prepared: false }
    expect(addedMessage([{ ...added, shown: true }])).toBe('Đang chiếu "Mở đầu.jpg".')
    expect(addedMessage([{ ...added, shown: true }, added])).toBe('Đã thêm 2 file, đang chiếu "Mở đầu.jpg".')
    expect(addedMessage([added])).toBe('Đã thêm "Mở đầu.jpg", đang ẩn.')
    expect(addedMessage([{ ...added, scene: null, prepared: true }])).toBe('Đã thêm "Mở đầu.jpg", hiện khi tắt slide.')
    expect(addedMessage([{ ...added, item: video, shown: true }])).toBe('Đang chiếu "Mở đầu.mp4". Đang tắt tiếng, bấm nút loa để bật.')
    expect(addedMessage([{ ...added, scene: null }])).toMatch(/Thêm lại/)
  })
})
