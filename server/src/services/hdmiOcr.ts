// Đọc chữ trên hình HDMI cho Lời tự động (cách 3, Daniel chọn 21/12): mỗi SAMPLE_MS lấy 1 ảnh BMP nhỏ (~2 ms) của nguồn HDMI
// trong OBS để biết slide đổi; vừa đổi và đã đứng yên (hiệu ứng chuyển xong) thì lấy ảnh lớn rồi đọc chữ.
// So 2 ảnh LIỀN NHAU bằng nét (detailDiff), không bằng độ sáng. Sửa 23/12, đo trên 4 video nền Giáng sinh thật: sao lấp
// lánh, ánh sáng đổi làm bản cũ (so với lần đọc trước, đòi gần như không nét nào đổi) tưởng slide chưa đứng yên nên kẹt lời
// cũ. Cùng 1 slide thì 2 ảnh liền nhau đổi tối đa 6% số nét, đang mờ dần ~30%, đổi chữ từ 56%.
import { z } from 'zod'
import { dataUrlToBuffer, decodeBmpGray, decodeBmpPlanes, detailChange, detailDiff, type GrayFrame } from '../lib/bmpFrame'
import { log } from '../lib/log'
import { readOutlinedText, readPlainText, type OcrEngine } from '../lib/ocrEngine'

export const SAMPLE_MS = 250
/** 2 ảnh liền nhau đổi quá cả 2 mức (số nét đổi / số nét, và / cả ảnh) = slide đang đổi. Nền video không lời: tới 1,2% ảnh. */
export const JUMP_RATIO = 0.15
export const JUMP_SHARE = 0.013
/** Hình không chịu đứng yên (nền quá động) thì chờ tối đa chừng này lượt rồi vẫn đọc. */
export const MAX_WAIT_TICKS = 8
/** Lưới an toàn: khác ảnh lần đọc trước hơn RECHECK_SHARE thì cứ chừng này lượt đọc lại 1 lần, phòng khi sót lần đổi slide. */
export const RECHECK_TICKS = 20
export const RECHECK_SHARE = 0.006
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

/** Đọc lại cùng 1 slide có thể lệch vài chữ: trùng từ 80% số từ thì coi là lời cũ (dải lời trên live không nháy). */
function sameWords(a: string, b: string): boolean {
  const words = a.split(/\s+/)
  const others = new Set(b.split(/\s+/))
  return words.filter((word) => others.has(word)).length >= 0.8 * Math.max(words.length, others.size)
}

export function createHdmiOcr({ request, engine, onText, onProblem }: HdmiOcrDeps) {
  let input: string | null = null
  let timer: NodeJS.Timeout | null = null
  let busy = false
  /** Tăng mỗi lần bắt đầu / ngừng: lượt đọc dở của lần trước không đụng vào trạng thái mới. */
  let session = 0
  let previous: GrayFrame | null = null
  let readFrame: GrayFrame | null = null
  let lastText: string | null = null
  let failing = false
  /** Slide vừa đổi mà chưa đọc; đã chờ mấy lượt; mấy lượt từ lần đọc trước. */
  let pending = true
  let waited = 0
  let sinceRead = 0
  /** Lời đang hiện là chữ sáng viền tối (nền video): slide sau không có chữ kiểu đó thì gần như chắc là hết lời. */
  let outlinedStyle = false

  function reset(): void {
    previous = readFrame = lastText = null
    pending = true
    outlinedStyle = false
    waited = sinceRead = 0
    // Ngừng giữa lúc đang đọc: tesseract bị tắt thì lượt đọc đó không bao giờ trả lời, không được chờ nó.
    session++
    busy = false
  }

  /** Lượt này có cần đọc chữ không: 'new' = slide mới đã đứng yên · 'recheck' = xem lại cho chắc. */
  function decide(frame: GrayFrame): 'new' | 'recheck' | null {
    if (!previous) return null
    const diff = detailDiff(frame, previous)
    const moving = diff.share > JUMP_SHARE && diff.ratio > JUMP_RATIO
    if (moving) pending = true
    if (pending) return !moving || ++waited >= MAX_WAIT_TICKS ? 'new' : null
    if (++sinceRead < RECHECK_TICKS || !readFrame || detailChange(frame, readFrame) <= RECHECK_SHARE) return null
    return 'recheck'
  }

  function report(text: string): void {
    if (text === lastText) return
    lastText = text
    onText(text)
  }

  async function shot(sourceName: string, size: typeof SMALL | typeof LARGE): Promise<Buffer> {
    const { imageData } = screenshotSchema.parse(await request('GetSourceScreenshot', { sourceName, ...size }))
    return dataUrlToBuffer(imageData)
  }

  async function tick(): Promise<void> {
    const sourceName = input
    if (!sourceName || busy) return
    const mine = session
    busy = true
    try {
      const frame = decodeBmpGray(await shot(sourceName, SMALL))
      if (mine !== session) return
      if (!frame) throw new Error('OBS trả ảnh không đọc được')
      const reason = decide(frame)
      previous = frame
      if (reason) {
        const planes = decodeBmpPlanes(await shot(sourceName, LARGE))
        if (!planes) throw new Error('OBS trả ảnh không đọc được')
        const outlined = await readOutlinedText(engine, planes)
        if (mine !== session) return
        // Hết lời: tắt dải lời ngay, đọc kỹ kiểu chữ khác (1–3 giây) sau. Xem lại slide đã biết là trống thì khỏi đọc kỹ.
        if (outlined === null && outlinedStyle && reason === 'new') report('')
        const text = outlined ?? (reason === 'recheck' && lastText === '' ? '' : await readPlainText(engine, planes))
        if (mine !== session) return
        if (text !== '') outlinedStyle = outlined !== null
        readFrame = frame
        pending = false
        waited = sinceRead = 0
        // Cùng chữ (vd chỉ nền slide đổi) thì không báo lại, lớp Lời bài hát không vẽ lại.
        if (!(reason === 'recheck' && lastText !== null && sameWords(text, lastText))) report(text)
      }
      if (failing) onProblem(null)
      failing = false
    } catch (error) {
      if (mine !== session) return
      if (!failing) {
        log.warn(`Đọc chữ hình HDMI lỗi: ${message(error)}`)
        onProblem(`Chưa đọc được chữ trên hình HDMI (${message(error)}). Kiểm tra nguồn HDMI trong OBS còn hình.`)
      }
      failing = true
    } finally {
      if (mine === session) busy = false
    }
  }

  return {
    /** Bắt đầu đọc chữ nguồn `sourceName` (đổi nguồn thì đọc lại từ đầu). */
    start(sourceName: string): void {
      if (input === sourceName && timer) return
      input = sourceName
      reset()
      timer ??= setInterval(() => void tick(), SAMPLE_MS)
      log.info(`Bắt đầu đọc chữ trên hình HDMI (${sourceName})`)
    },
    stop(): void {
      if (!timer) return
      clearInterval(timer)
      timer = null
      input = null
      reset()
      failing = false
      void engine.close().catch(() => {})
      log.info('Ngừng đọc chữ trên hình HDMI')
    },
    /** Cho test: chạy 1 lượt ngay. */
    tick,
  }
}

export type HdmiOcr = ReturnType<typeof createHdmiOcr>
