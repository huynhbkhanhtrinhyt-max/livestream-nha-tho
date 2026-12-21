// hdmiOcr nhận đổi slide trên hình HDMI bằng ảnh nhỏ 64×36 của slide mẫu (lấy mẫu như OBS thu nhỏ, __fixtures__/hdmi-slides).
// Mỗi tick = 0,5 giây; OCR giả trả chữ của slide đang hiện.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { blend, grayBmp, noisy, thumbBmp, thumbFrame } from '../lib/__fixtures__/hdmi-slides/hdmiSlides'
import type { OcrEngine } from '../lib/ocrEngine'
import { createHdmiOcr } from './hdmiOcr'

const LARGE_BMP = grayBmp({ width: 4, height: 4, pixels: new Float32Array(16) })
const dataUrl = (bmp: Buffer) => `data:image/bmp;base64,${bmp.toString('base64')}`

function setup() {
  const screen = { small: thumbBmp('ppt-loi-2-dong'), text: '' }
  let broken = false
  const request = vi.fn(async (type: string, data?: Record<string, unknown>) => {
    if (type !== 'GetSourceScreenshot' || broken) throw new Error('OBS không trả lời')
    return { imageData: dataUrl(data?.imageWidth === 64 ? screen.small : LARGE_BMP) }
  })
  const recognize = vi.fn(async () => ({ text: screen.text, confidence: 95 }))
  const engine: OcrEngine = { recognize, close: vi.fn(async () => {}) }
  const onText = vi.fn()
  const onProblem = vi.fn()
  const ocr = createHdmiOcr({ request, engine, onText, onProblem })
  ocr.start('Video Capture Device')
  /** Đưa slide (ảnh nhỏ + chữ) lên hình HDMI rồi chờ `ticks` lượt. */
  const show = async (small: Buffer, text: string, ticks = 1) => {
    screen.small = small
    screen.text = text
    for (let i = 0; i < ticks; i++) await ocr.tick()
  }
  const texts = () => onText.mock.calls.map(([text]) => text as string)
  return { ocr, show, texts, recognize, onProblem, setBroken: (value: boolean) => void (broken = value) }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('hdmiOcr: nhận đổi slide', () => {
  it('slide đứng yên: đọc đúng 1 lần (sau khi chắc slide đã đứng yên)', async () => {
    const { show, texts, recognize } = setup()
    await show(thumbBmp('ppt-loi-2-dong'), 'Lời 1', 4)
    expect(texts()).toEqual(['Lời 1'])
    expect(recognize).toHaveBeenCalledTimes(1)
  })

  it('sang slide lời kế tiếp cùng kiểu (trước 22/12 không nhận ra): đọc lại', async () => {
    const { show, texts } = setup()
    await show(thumbBmp('ppt-loi-2-dong'), 'Lời 1', 2)
    await show(thumbBmp('ppt-loi-2-dong-tiep'), 'Lời 2', 2)
    await show(thumbBmp('ppt-tua-de'), 'Tựa đề', 2)
    expect(texts()).toEqual(['Lời 1', 'Lời 2', 'Tựa đề'])
  })

  it('chuyển slide mờ dần: không đọc khung đang chuyển, chỉ đọc khi slide mới đứng yên', async () => {
    const { show, texts } = setup()
    const a = thumbFrame('ppt-loi-2-dong')
    const b = thumbFrame('ppt-loi-2-dong-tiep')
    await show(grayBmp(a), 'Lời 1', 2)
    for (const t of [0.25, 0.5, 0.75]) await show(grayBmp(blend(a, b, t)), 'chữ chồng nhau')
    await show(grayBmp(b), 'Lời 2', 2)
    expect(texts()).toEqual(['Lời 1', 'Lời 2'])
  })

  it('nhiễu nhẹ của card thu trên cùng 1 slide: không đọc lại', async () => {
    const { show, texts, recognize } = setup()
    const frame = thumbFrame('hdmi-tuong-phan-thap')
    for (let seed = 1; seed <= 8; seed++) await show(grayBmp(noisy(frame, 6, seed)), 'Lời mờ')
    expect(texts()).toEqual(['Lời mờ'])
    expect(recognize).toHaveBeenCalledTimes(1)
  })

  it('nền video chuyển động, chữ đứng yên (trước 22/12 không bao giờ đọc): đọc 1 lần, đổi chữ thì đọc lại', async () => {
    const { show, texts, recognize } = setup()
    for (const id of ['fs-nen-video', 'fs-nen-video-f1', 'fs-nen-video-f2', 'fs-nen-video-f1', 'fs-nen-video']) {
      await show(thumbBmp(id), 'Sáng danh Chúa')
    }
    expect(texts()).toEqual(['Sáng danh Chúa'])
    expect(recognize).toHaveBeenCalledTimes(1)
    await show(thumbBmp('fs-nen-video-doi-chu'), 'Vì có một con trẻ', 2)
    expect(texts()).toEqual(['Sáng danh Chúa', 'Vì có một con trẻ'])
  })

  it('slide trống: báo chữ rỗng (dải lời tắt)', async () => {
    const { show, texts } = setup()
    await show(thumbBmp('fs-loi-vien'), 'Ha-lê-lu-gia!', 2)
    await show(thumbBmp('fs-trong'), '', 2)
    expect(texts()).toEqual(['Ha-lê-lu-gia!', ''])
  })

  it('ảnh đổi mà chữ y như cũ: không báo lại (lớp Lời bài hát không vẽ lại)', async () => {
    const { show, texts, recognize } = setup()
    await show(thumbBmp('ppt-loi-2-dong'), 'Lời 1', 2)
    await show(thumbBmp('hdmi-mo'), 'Lời 1', 2)
    expect(recognize).toHaveBeenCalledTimes(2)
    expect(texts()).toEqual(['Lời 1'])
  })

  it('đổi nguồn HDMI: đọc lại từ đầu', async () => {
    const { ocr, show, texts } = setup()
    await show(thumbBmp('ppt-loi-2-dong'), 'Lời 1', 2)
    ocr.start('Nguồn khác')
    await show(thumbBmp('ppt-loi-2-dong'), 'Lời 1', 2)
    expect(texts()).toEqual(['Lời 1', 'Lời 1'])
  })

  it('OBS không trả ảnh: báo 1 lần, có ảnh lại thì xoá báo lỗi', async () => {
    const { show, texts, onProblem, setBroken } = setup()
    setBroken(true)
    await show(thumbBmp('ppt-loi-2-dong'), 'Lời 1', 3)
    expect(onProblem).toHaveBeenCalledTimes(1)
    expect(onProblem.mock.calls[0][0]).toMatch(/Chưa đọc được chữ/)
    setBroken(false)
    await show(thumbBmp('ppt-loi-2-dong'), 'Lời 1', 2)
    expect(onProblem).toHaveBeenLastCalledWith(null)
    expect(texts()).toEqual(['Lời 1'])
  })
})
