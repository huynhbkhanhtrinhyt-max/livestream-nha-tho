// hdmiOcr nhận đổi slide trên hình HDMI bằng ảnh nhỏ 64×36 của slide mẫu (lấy mẫu như OBS thu nhỏ, __fixtures__/hdmi-slides).
// Mỗi tick = SAMPLE_MS; OCR giả trả chữ của slide đang hiện.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { blend, grayBmp, noisy, thumbBmp, thumbFrame } from '../lib/__fixtures__/hdmi-slides/hdmiSlides'
import type { OcrEngine } from '../lib/ocrEngine'
import { MAX_WAIT_TICKS, RECHECK_TICKS, createHdmiOcr } from './hdmiOcr'

const LARGE_BMP = grayBmp({ width: 4, height: 4, pixels: new Float32Array(16) })
/** Ảnh lớn có 3 "chữ cái" trắng trên nền tối (lời kiểu nền video). */
const OUTLINED_BMP = (() => {
  const pixels = new Float32Array(200 * 100).fill(20)
  for (const x of [60, 90, 120]) for (let y = 30; y < 70; y++) pixels.fill(255, y * 200 + x, y * 200 + x + 14)
  return grayBmp({ width: 200, height: 100, pixels })
})()
const dataUrl = (bmp: Buffer) => `data:image/bmp;base64,${bmp.toString('base64')}`

/** Slide mẫu + ~1% điểm sao sáng, mỗi lượt `t` một chỗ khác (như hạt sáng trong video nền Giáng sinh). */
function sparkling(id: string, t: number): Buffer {
  const frame = thumbFrame(id)
  const pixels = Float32Array.from(frame.pixels)
  for (let i = 0; i < 6; i++) pixels[(i * 397 + t * 131) % pixels.length] = 200
  return grayBmp({ ...frame, pixels })
}

function setup() {
  const screen = { small: thumbBmp('ppt-loi-2-dong'), text: '', large: LARGE_BMP }
  let broken = false
  const request = vi.fn(async (type: string, data?: Record<string, unknown>) => {
    if (type !== 'GetSourceScreenshot' || broken) throw new Error('OBS không trả lời')
    return { imageData: dataUrl(data?.imageWidth === 64 ? screen.small : screen.large) }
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
  return { ocr, screen, show, texts, recognize, onProblem, setBroken: (value: boolean) => void (broken = value) }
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

  it('sao lấp lánh quanh chữ (nền Giáng sinh, lỗi 23/12): vẫn đọc ngay, sang slide sau không kẹt lời cũ', async () => {
    const { show, texts } = setup()
    for (let t = 0; t < 5; t++) await show(sparkling('fs-loi-vien', t), 'Lời 1')
    expect(texts()).toEqual(['Lời 1'])
    for (let t = 5; t < 8; t++) await show(sparkling('fs-loi-3-dong', t), 'Lời 2')
    expect(texts()).toEqual(['Lời 1', 'Lời 2'])
  })

  it('hình không chịu đứng yên: chờ tối đa vài lượt rồi vẫn đọc', async () => {
    const { show, texts } = setup()
    for (let t = 0; t <= MAX_WAIT_TICKS; t++) await show(thumbBmp(t % 2 ? 'ppt-loi-2-dong' : 'fs-loi-vien'), 'Lời 1')
    expect(texts()).toEqual(['Lời 1'])
  })

  it('đổi chữ quá từ từ nên sót: vài giây sau đọc lại; đọc lại chỉ lệch 1 chữ thì giữ lời cũ (không nháy)', async () => {
    const { show, texts } = setup()
    const a = thumbFrame('ppt-loi-2-dong')
    const b = thumbFrame('ppt-loi-2-dong-tiep')
    await show(grayBmp(a), 'Mừng Chúa giáng sinh đêm nay', 2)
    for (let t = 1; t <= 20; t++) await show(grayBmp(blend(a, b, t / 20)), 'Mừng Chúa giáng sinh đêm nạy')
    expect(texts()).toEqual(['Mừng Chúa giáng sinh đêm nay'])
    await show(grayBmp(a), 'Mừng Chúa giáng sinh đêm nay', 2)
    for (let t = 1; t <= 20; t++) await show(grayBmp(blend(a, b, t / 20)), 'Bình an cho muôn dân dưới thế', t === 20 ? RECHECK_TICKS : 1)
    expect(texts().at(-1)).toBe('Bình an cho muôn dân dưới thế')
  })

  it('slide trống: báo chữ rỗng (dải lời tắt)', async () => {
    const { show, texts } = setup()
    await show(thumbBmp('fs-loi-vien'), 'Ha-lê-lu-gia!', 2)
    await show(thumbBmp('fs-trong'), '', 2)
    expect(texts()).toEqual(['Ha-lê-lu-gia!', ''])
  })

  it('hết lời trên nền video: tắt dải lời ngay, không chờ đọc kỹ xong (nền video tốn 1–3 giây)', async () => {
    const { screen, show, texts, recognize } = setup()
    screen.large = OUTLINED_BMP
    await show(thumbBmp('fs-loi-vien'), 'Mừng Chúa', 2)
    screen.large = LARGE_BMP
    let shownWhileReading: string[] = []
    recognize.mockImplementationOnce(async () => {
      shownWhileReading = texts()
      return { text: 'g3 gỡ lo', confidence: 20 }
    })
    await show(thumbBmp('fs-trong'), '', 2)
    expect(shownWhileReading).toEqual(['Mừng Chúa', ''])
    expect(texts()).toEqual(['Mừng Chúa', ''])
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

  it('bấm Tắt đúng lúc đang đọc (tesseract không bao giờ trả lời lượt đó): bật lại vẫn đọc được', async () => {
    const { ocr, show, texts, recognize } = setup()
    recognize.mockImplementationOnce(() => new Promise(() => {}))
    await show(thumbBmp('ppt-loi-2-dong'), 'Lời 1')
    void ocr.tick()
    await vi.advanceTimersByTimeAsync(0)
    ocr.stop()
    ocr.start('Video Capture Device')
    await show(thumbBmp('ppt-loi-2-dong'), 'Lời 1', 2)
    expect(texts()).toEqual(['Lời 1'])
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
