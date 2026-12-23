import { describe, expect, it } from 'vitest'
import { blend, noisy, thumbFrame } from './__fixtures__/hdmi-slides/hdmiSlides'
import {
  dataUrlToBuffer,
  decodeBmpGray,
  decodeBmpPlanes,
  detailChange,
  detailDiff,
  otsuThreshold,
  planesFromRgb,
  separateText,
  toPgm,
} from './bmpFrame'

/** BMP 24 bit không nén (giống OBS GetSourceScreenshot imageFormat 'bmp'); `topDown` = chiều cao âm. */
function bmp(width: number, height: number, color: (x: number, y: number) => [number, number, number], topDown = false): Buffer {
  const stride = Math.floor((24 * width + 31) / 32) * 4
  const data = Buffer.alloc(54 + stride * height)
  data.write('BM', 0, 'ascii')
  data.writeUInt32LE(data.length, 2)
  data.writeUInt32LE(54, 10)
  data.writeUInt32LE(40, 14)
  data.writeInt32LE(width, 18)
  data.writeInt32LE(topDown ? -height : height, 22)
  data.writeUInt16LE(1, 26)
  data.writeUInt16LE(24, 28)
  for (let y = 0; y < height; y++) {
    const row = topDown ? y : height - 1 - y
    for (let x = 0; x < width; x++) {
      const [r, g, b] = color(x, y)
      data.set([b, g, r], 54 + row * stride + x * 3)
    }
  }
  return data
}

const solid = (width: number, height: number, rgb: [number, number, number]) => bmp(width, height, () => rgb)

describe('bmpFrame: đọc BMP', () => {
  it('đọc BMP 24 bit ra độ sáng, ảnh hỏng thì null', () => {
    const frame = decodeBmpGray(solid(64, 36, [255, 255, 255]))
    expect(frame).toMatchObject({ width: 64, height: 36 })
    expect(frame!.pixels[0]).toBeCloseTo(255, 0)
    expect(decodeBmpGray(Buffer.from('không phải ảnh'))).toBeNull()
    expect(decodeBmpGray(solid(64, 36, [0, 0, 0]).subarray(0, 100))).toBeNull()
  })

  it('dòng trên cùng luôn ở đầu, BMP ghi xuôi hay ngược đều vậy (ảnh lớn đọc chữ không bị lộn ngược)', () => {
    const topWhite = (_x: number, y: number): [number, number, number] => (y === 0 ? [255, 255, 255] : [0, 0, 0])
    for (const topDown of [false, true]) {
      expect(decodeBmpGray(bmp(4, 3, topWhite, topDown))!.pixels[0]).toBeCloseTo(255, 0)
      expect(decodeBmpPlanes(bmp(4, 3, topWhite, topDown))!.luma[0]).toBe(255)
    }
  })

  it('ảnh lớn → độ sáng + độ trắng (kênh màu thấp nhất)', () => {
    const planes = decodeBmpPlanes(solid(2, 2, [242, 193, 78]))!
    expect(planes).toMatchObject({ width: 2, height: 2 })
    expect(planes.luma[0]).toBe(Math.round(0.299 * 242 + 0.587 * 193 + 0.114 * 78))
    expect(planes.white[0]).toBe(78)
    expect(decodeBmpPlanes(Buffer.from('hỏng'))).toBeNull()
  })

  it('data URL của OBS → Buffer', () => {
    expect(dataUrlToBuffer(`data:image/bmp;base64,${Buffer.from('BM').toString('base64')}`).toString()).toBe('BM')
  })
})

describe('bmpFrame: tách chữ cho lượt đọc thứ 2', () => {
  it('Otsu chia đúng 2 nhóm sáng/tối', () => {
    const values = Uint8Array.from([...Array<number>(90).fill(40), ...Array<number>(10).fill(230)])
    const threshold = otsuThreshold(values)
    expect(threshold).toBeGreaterThanOrEqual(40)
    expect(threshold).toBeLessThan(230)
  })

  it('chữ trắng trên nền màu → chữ đen nền trắng; chữ đen trên nền trắng giữ nguyên chiều', () => {
    // 10 điểm "chữ" trắng giữa 90 điểm nền vàng/xanh lá (độ trắng thấp vì có 1 kênh màu thấp).
    const rgb = new Uint8Array(100 * 3)
    for (let i = 0; i < 100; i++) rgb.set(i < 10 ? [255, 255, 255] : i % 2 ? [242, 193, 78] : [151, 188, 98], i * 3)
    const white = separateText(planesFromRgb(100, 1, rgb))
    expect(white[0]).toBe(0)
    expect(white[50]).toBe(255)
    const dark = new Uint8Array(100 * 3).fill(255)
    dark.fill(17, 0, 30)
    const black = separateText(planesFromRgb(100, 1, dark))
    expect(black[0]).toBe(0)
    expect(black[50]).toBe(255)
  })

  it('PGM: đầu file + điểm ảnh xám', () => {
    const pgm = toPgm(2, 1, Uint8Array.from([0, 255]))
    expect(pgm.toString('ascii', 0, 11)).toBe('P5\n2 1\n255\n')
    expect([...pgm.subarray(11)]).toEqual([0, 255])
  })
})

describe('bmpFrame.detailChange (ảnh nhỏ 64×36 của slide mẫu, lấy mẫu như OBS)', () => {
  it('cùng ảnh = 0, khác cỡ = 1', () => {
    const frame = thumbFrame('ppt-loi-2-dong')
    expect(detailChange(frame, frame)).toBe(0)
    expect(detailChange(frame, decodeBmpGray(solid(4, 4, [0, 0, 0]))!)).toBe(1)
  })

  it('đổi chữ: rõ ràng hơn hẳn ngưỡng đổi slide (kể cả sang slide lời kế tiếp cùng kiểu)', () => {
    const pairs = [
      ['ppt-loi-2-dong', 'ppt-loi-2-dong-tiep'],
      ['ppt-loi-2-dong', 'ppt-tua-de'],
      ['ppt-loi-2-dong', 'hdmi-chu-nho'],
      ['ppt-loi-4-dong', 'ppt-cau-hoi'],
      ['fs-loi-vien', 'fs-trong'],
      ['fs-nen-video-f2', 'fs-nen-video-doi-chu'],
    ]
    for (const [a, b] of pairs) expect(detailChange(thumbFrame(a), thumbFrame(b)), `${a} → ${b}`).toBeGreaterThan(0.03)
  })

  it('nền video trôi, nhiễu của card thu (±8): chữ không đổi thì ~0', () => {
    expect(detailChange(thumbFrame('fs-nen-video'), thumbFrame('fs-nen-video-f1'))).toBeLessThan(0.002)
    expect(detailChange(thumbFrame('fs-nen-video-f1'), thumbFrame('fs-nen-video-f2'))).toBeLessThan(0.002)
    const frame = thumbFrame('hdmi-tuong-phan-thap')
    expect(detailChange(noisy(frame, 8, 1), noisy(frame, 8, 2))).toBeLessThan(0.002)
  })

  it('tỉ lệ trên số nét: đang mờ dần ~0,3, đổi chữ trên 0,5, nền trôi ~0', () => {
    const a = thumbFrame('ppt-loi-2-dong')
    const b = thumbFrame('ppt-loi-2-dong-tiep')
    expect(detailDiff(a, b).ratio).toBeGreaterThan(0.5)
    expect(detailDiff(blend(a, b, 0.25), blend(a, b, 0.5)).ratio).toBeGreaterThan(0.2)
    expect(detailDiff(thumbFrame('fs-nen-video'), thumbFrame('fs-nen-video-f1')).ratio).toBeLessThan(0.05)
    expect(detailDiff(a, a)).toEqual({ share: 0, ratio: 0 })
  })

  it('đang chuyển slide mờ dần: 2 khung liền nhau vẫn khác (chưa coi là đứng yên)', () => {
    const a = thumbFrame('ppt-loi-2-dong')
    const b = thumbFrame('ppt-loi-2-dong-tiep')
    expect(detailChange(blend(a, b, 0.25), blend(a, b, 0.5))).toBeGreaterThan(0.01)
  })
})
