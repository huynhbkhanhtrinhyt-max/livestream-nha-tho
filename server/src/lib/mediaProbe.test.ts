import { describe, expect, it } from 'vitest'
import { isHeavy } from './lightVideo'
import { parseMediaInfo } from './mediaProbe'

const head = "Input #0, mov,mp4, from 'a.mp4':\n  Duration: 00:01:02.50, start: 0.000000, bitrate: 2868 kb/s\n"
const video = '  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p, 1280x720, 30 fps\n'

describe('mediaProbe', () => {
  it('video thường', () => {
    expect(parseMediaInfo(head + video)).toEqual({ hasPicture: true, seconds: 62.5, rotation: 0, codec: 'h264', width: 1280, height: 720, hdr: false })
  })

  it('điện thoại quay dọc: đổi góc của ffmpeg (ngược chiều kim đồng hồ) sang góc của OBS', () => {
    const turned = (degrees: string) => parseMediaInfo(`${head}${video}      Display Matrix: rotation of ${degrees} degrees\n`).rotation
    expect([turned('-90.00'), turned('90.00'), turned('180.00'), turned('-0.00')]).toEqual([90, 270, 180, 0])
  })

  it('file nhạc có ảnh bìa, hoặc file không phải video: không có hình', () => {
    expect(parseMediaInfo(`${head}  Stream #0:0: Audio: mp3\n  Stream #0:1: Video: mjpeg, 500x500 (attached pic)\n`).hasPicture).toBe(false)
    expect(parseMediaInfo('a.txt: Invalid data found when processing input').hasPicture).toBe(false)
  })

  it('kiểu nén + cỡ hình: biết video nào nặng quá', () => {
    const about = (line: string) => parseMediaInfo(`${head}  Stream #0:0[0x1](und): Video: ${line}\n`)
    const christmas = about('av1 (libdav1d) (Main) (av01 / 0x31307661), yuv420p(tv, bt709), 3840x2160 [SAR 1:1 DAR 16:9], 3362 kb/s, 29.97 fps')
    expect(christmas).toMatchObject({ codec: 'av1', width: 3840, height: 2160 })
    expect(isHeavy(christmas)).toBe(true)
    expect(isHeavy(about('hevc (Main) (hvc1 / 0x31637668), yuv420p(tv), 1920x1080, 30 fps'))).toBe(true)
    expect(isHeavy(about('h264 (High) (avc1 / 0x31637661), yuv420p, 3840x2160, 30 fps'))).toBe(true)
    expect(isHeavy(about('h264 (High) (avc1 / 0x31637661), yuv420p, 1920x1080, 60 fps'))).toBe(false)
    // HDR và quay dọc thì để nguyên
    expect(isHeavy(about('hevc (Main 10) (hvc1 / 0x31637668), yuv420p10le(tv, bt2020nc/bt2020/arib-std-b67), 3840x2160, 30 fps'))).toBe(false)
    expect(isHeavy({ ...christmas, rotation: 90 })).toBe(false)
  })
})
