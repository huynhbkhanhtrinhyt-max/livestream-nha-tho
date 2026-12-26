import { describe, expect, it } from 'vitest'
import { parseMediaInfo } from './mediaProbe'

const head = "Input #0, mov,mp4, from 'a.mp4':\n  Duration: 00:01:02.50, start: 0.000000, bitrate: 2868 kb/s\n"
const video = '  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p, 1280x720, 30 fps\n'

describe('mediaProbe', () => {
  it('video thường', () => {
    expect(parseMediaInfo(head + video)).toEqual({ hasPicture: true, seconds: 62.5, rotation: 0 })
  })

  it('điện thoại quay dọc: đổi góc của ffmpeg (ngược chiều kim đồng hồ) sang góc của OBS', () => {
    const turned = (degrees: string) => parseMediaInfo(`${head}${video}      Display Matrix: rotation of ${degrees} degrees\n`).rotation
    expect([turned('-90.00'), turned('90.00'), turned('180.00'), turned('-0.00')]).toEqual([90, 270, 180, 0])
  })

  it('file nhạc có ảnh bìa, hoặc file không phải video: không có hình', () => {
    expect(parseMediaInfo(`${head}  Stream #0:0: Audio: mp3\n  Stream #0:1: Video: mjpeg, 500x500 (attached pic)\n`).hasPicture).toBe(false)
    expect(parseMediaInfo('a.txt: Invalid data found when processing input').hasPicture).toBe(false)
  })
})
