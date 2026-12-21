// Đọc chữ trên hình HDMI cho Lời tự động (cách 3, Daniel chọn 21/12): mỗi SAMPLE_MS lấy 1 ảnh BMP nhỏ của nguồn HDMI
// trong OBS để biết slide đổi; slide khác lần đọc trước và đã đứng yên (hiệu ứng chuyển xong) thì lấy ảnh lớn rồi đọc chữ.
// So 2 ảnh bằng NÉT (detailChange), không bằng độ sáng trung bình (sửa 22/12, đo trên ảnh mẫu __fixtures__/hdmi-slides):
// sang slide lời kế tiếp cùng kiểu chỉ lệch độ sáng trung bình ~5,6 (dưới ngưỡng cũ 6 nên lời trên live không đổi), còn
// nền video trôi chậm lệch ~3,5 mỗi nửa giây (trên ngưỡng "đứng yên" cũ 2,5 nên không bao giờ đọc chữ).
import { z } from 'zod'
import { dataUrlToBuffer, decodeBmpGray, decodeBmpPlanes, detailChange, type GrayFrame } from '../lib/bmpFrame'
import { log } from '../lib/log'
import { readSlideText, type OcrEngine } from '../lib/ocrEngine'

export const SAMPLE_MS = 500
/** Khác ảnh lần đọc trước hơn chừng này (tỉ lệ điểm có nét đổi) = slide mới. Ảnh mẫu đổi chữ: 1,3–13%. */
export const CHANGE_SHARE = 0.006
/** 2 ảnh liền nhau đổi dưới chừng này = slide đã đứng yên. Ảnh mẫu: đang chuyển mờ dần ~2%, nền video / nhiễu nhẹ 0%. */
export const STABLE_SHARE = 0.003
const SMALL = { imageFormat: 'bmp', imageWidth: 64, imageHeight: 36 }
/** Ảnh lớn cũng lấy BMP: đọc thẳng điểm ảnh để tách chữ khỏi nền khi cần (PNG phải giải nén). */
const LARGE = { imageFormat: 'bmp', imageWidth: 1600, imageHeight: 900 }

const screenshotSchema = z.object({ imageData: z.string() })

export interface HdmiOcrDeps {
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  engine: OcrEngine
  /** Chữ đọc được ('' = slide không có chữ). Chỉ báo khi chữ khác lần báo trước. */
  onText: (text: string) => void
  /** Lỗi khi đọc (null = đã ổn lại). */
  onProblem: (problem: string | null) => void
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createHdmiOcr({ request, engine, onText, onProblem }: HdmiOcrDeps) {
  let input: string | null = null
  let timer: NodeJS.Timeout | null = null
  let busy = false
  let previous: GrayFrame | null = null
  let readFrame: GrayFrame | null = null
  let lastText: string | null = null
  let failing = false

  async function shot(sourceName: string, size: typeof SMALL | typeof LARGE): Promise<Buffer> {
    const { imageData } = screenshotSchema.parse(await request('GetSourceScreenshot', { sourceName, ...size }))
    return dataUrlToBuffer(imageData)
  }

  async function tick(): Promise<void> {
    const sourceName = input
    if (!sourceName || busy) return
    busy = true
    try {
      const frame = decodeBmpGray(await shot(sourceName, SMALL))
      if (!frame) throw new Error('OBS trả ảnh không đọc được')
      const stable = previous !== null && detailChange(frame, previous) < STABLE_SHARE
      const changed = readFrame === null || detailChange(frame, readFrame) > CHANGE_SHARE
      previous = frame
      if (stable && changed) {
        const planes = decodeBmpPlanes(await shot(sourceName, LARGE))
        if (!planes) throw new Error('OBS trả ảnh không đọc được')
        const text = await readSlideText(engine, planes)
        if (input !== sourceName) return
        readFrame = frame
        // Cùng chữ (vd chỉ nền slide đổi) thì không báo lại, lớp Lời bài hát không vẽ lại.
        if (text !== lastText) {
          lastText = text
          onText(text)
        }
      }
      if (failing) onProblem(null)
      failing = false
    } catch (error) {
      if (!failing) {
        log.warn(`Đọc chữ hình HDMI lỗi: ${message(error)}`)
        onProblem(`Chưa đọc được chữ trên hình HDMI (${message(error)}). Kiểm tra nguồn HDMI trong OBS còn hình.`)
      }
      failing = true
    } finally {
      busy = false
    }
  }

  return {
    /** Bắt đầu đọc chữ nguồn `sourceName` (đổi nguồn thì đọc lại từ đầu). */
    start(sourceName: string): void {
      if (input === sourceName && timer) return
      input = sourceName
      previous = readFrame = null
      lastText = null
      timer ??= setInterval(() => void tick(), SAMPLE_MS)
      log.info(`Bắt đầu đọc chữ trên hình HDMI (${sourceName})`)
    },
    stop(): void {
      if (!timer) return
      clearInterval(timer)
      timer = null
      input = previous = readFrame = lastText = null
      failing = false
      void engine.close().catch(() => {})
      log.info('Ngừng đọc chữ trên hình HDMI')
    },
    /** Cho test: chạy 1 lượt ngay. */
    tick,
  }
}

export type HdmiOcr = ReturnType<typeof createHdmiOcr>
