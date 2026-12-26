import { describe, expect, it } from 'vitest'
import type { MediaView } from '@shared/protocol'
import { addedMessage, clock, describeVideo, fileSize, unusedMedia } from './mediaText'

const video: MediaView = { id: 'm00001', name: 'Mở đầu.mp4', kind: 'video', loop: false, bytes: 1, seconds: 135, play: null }

describe('mediaText', () => {
  it('thời gian và cỡ file', () => {
    expect([0, 9, 135, 3725].map(clock)).toEqual(['0:00', '0:09', '2:15', '1:02:05'])
    expect([200_000, 340 * 1024 ** 2, 1.5 * 1024 ** 3].map(fileSize)).toEqual(['dưới 1 MB', '340 MB', '1,5 GB'])
  })

  it('mục Đã dùng: chỉ file chưa nằm trong cảnh', () => {
    const other = { ...video, id: 'm00002', name: 'Thông báo.jpg' }
    expect(unusedMedia([video, other], [{ name: 'Mở đầu.mp4' }])).toEqual([other])
  })

  it('dòng dưới tên video: dài bao lâu, còn bao lâu, tạm dừng, đã hết', () => {
    expect(describeVideo(video, false, null)).toBe('Dài 2:15')
    expect(describeVideo({ ...video, play: { state: 'playing', leftMs: 80_000 } }, true, 80)).toBe('Còn 1:20')
    expect(describeVideo({ ...video, play: { state: 'paused', leftMs: 80_000 } }, true, 80)).toBe('Đang tạm dừng, còn 1:20')
    expect(describeVideo({ ...video, play: { state: 'ended', leftMs: 0 } }, true, 0)).toMatch(/hình cuối/)
  })

  it('câu báo sau khi thêm; OBS chưa mở thì chỉ cách thêm lại', () => {
    expect(addedMessage([{ item: video, scene: 'Scene' }])).toMatch(/"Mở đầu.mp4".*đang ẩn/)
    expect(addedMessage([{ item: video, scene: 'Scene' }, { item: video, scene: 'Scene' }])).toMatch(/2 file/)
    expect(addedMessage([{ item: video, scene: null }])).toMatch(/Thêm lại/)
  })
})
