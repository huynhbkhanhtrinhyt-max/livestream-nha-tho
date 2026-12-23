// Đọc chữ tiếng Việt trong ảnh (Daniel chọn 21/12, cách 3 của Lời tự động khi chiếu qua HDMI). Windows OCR không có
// tiếng Việt, nên dùng tesseract.js (chạy trong Node, không cần cài thêm, không cần quyền Admin) + dữ liệu tiếng Việt
// đóng gói trong node_modules: chạy không cần internet. Đo 22/12 trên máy dev (ảnh mẫu __fixtures__/hdmi-slides,
// ảnh PGM 1600×900): 0,05–0,35 giây/slide.
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { createWorker, type Worker } from 'tesseract.js'
import { separateText, toPgm, type OcrPlanes } from './bmpFrame'
import { extractOutlinedText } from './textMask'

const require = createRequire(import.meta.url)

export interface OcrResult {
  text: string
  /** Độ tin cậy trung bình 0..100 của tesseract. */
  confidence: number
}

export interface OcrEngine {
  /** Đọc ảnh (PNG, JPEG, PGM…). */
  recognize(image: Buffer): Promise<OcrResult>
  close(): Promise<void>
}

/**
 * Lượt đọc đầu (ảnh xám) chắc chừng này thì thôi. Thấp hơn (đo 22/12: chữ trắng có bóng trên nền ảnh nhiều màu chỉ 44–48,
 * slide thường 87–96) thì đọc lại ảnh đã tách chữ khỏi nền.
 */
export const CONFIDENT = 90
/** Ảnh đã tách lời khỏi nền (textMask): chắc từ chừng này là dùng (đo 23/12: lời thật trên 4 video nền 84–95). */
export const CONFIDENT_OUTLINED = 70
/**
 * Dưới chừng này là chữ rác do hình nền, coi như slide không có chữ (đo 23/12: nền video không lời 18–40, chữ thật thấp
 * nhất 79). Lượt đầu đã dưới HOPELESS thì khỏi đọc lượt 2 (mỗi lượt trên nền video tốn 1–3 giây).
 */
export const TRUSTED = 60
export const HOPELESS = 42

export function createOcrEngine(cacheDir: string): OcrEngine {
  let worker: Promise<Worker> | null = null
  const langPath = path.join(path.dirname(require.resolve('@tesseract.js-data/vie/package.json')), '4.0.0_best_int')

  return {
    async recognize(image) {
      if (!worker) mkdirSync(cacheDir, { recursive: true })
      worker ??= createWorker('vie', 1, { langPath, cachePath: cacheDir, gzip: true })
      const { data } = await (await worker).recognize(image)
      return { text: data.text, confidence: data.confidence }
    },
    async close() {
      const current = worker
      worker = null
      if (current) await (await current).terminate()
    },
  }
}

/**
 * Lời sáng có viền / bóng tối (trên nền video, nền ảnh, nền đậm màu): tách khỏi nền rồi đọc. null = slide không có chữ kiểu
 * này, hoặc đọc chưa đủ tin cậy.
 */
export async function readOutlinedText(engine: OcrEngine, planes: OcrPlanes): Promise<string | null> {
  const outlined = extractOutlinedText(planes)
  if (!outlined) return null
  const result = await engine.recognize(toPgm(outlined.width, outlined.height, outlined.pixels))
  return result.confidence >= CONFIDENT_OUTLINED ? cleanOcrText(result.text) : null
}

/**
 * Chữ kiểu khác (chữ đen nền trắng, chữ nhạt): lượt 1 đọc ảnh xám; kém tin cậy thì lượt 2 đọc ảnh tách bằng kênh "độ trắng",
 * lấy lượt tin cậy hơn. '' = không có chữ. Nền video không lời thì tốn 1–3 giây.
 */
export async function readPlainText(engine: OcrEngine, planes: OcrPlanes): Promise<string> {
  const first = await engine.recognize(toPgm(planes.width, planes.height, planes.luma))
  if (first.confidence >= CONFIDENT) return cleanOcrText(first.text)
  if (first.confidence < HOPELESS) return ''
  const second = await engine.recognize(toPgm(planes.width, planes.height, separateText(planes)))
  const best = second.confidence > first.confidence ? second : first
  return best.confidence < TRUSTED ? '' : cleanOcrText(best.text)
}

/** Chữ trên 1 slide ('' = không có chữ). */
export const readSlideText = async (engine: OcrEngine, planes: OcrPlanes): Promise<string> =>
  (await readOutlinedText(engine, planes)) ?? readPlainText(engine, planes)

/**
 * Slide tự xuống dòng khi câu dài ("…giáng sinh tuyệt" / "vời, thật hạnh phúc…"): dòng sau bắt đầu bằng chữ thường mà dòng
 * trước chưa hết câu thì nối lại, để dải lời ngắt đúng chỗ như lấy chữ qua mạng.
 */
export function joinWrappedLines(text: string): string {
  return text.replace(/([^\n.,;:!?…])\n(?=\p{Ll})/gu, '$1 ')
}

/** Ký tự lẻ OCR hay đọc ra ở đầu/cuối dòng từ viền khung, đường kẻ của hình nền. */
const STRAY_EDGES = /^[|¦_~•*\s]+|[|¦_~•*\s]+$/gu
/** Dòng ghi bản quyền / giấy phép ở chân slide bài hát: không phải lời. */
const COPYRIGHT_LINE = /^(©|\(c\)\s)|\bccli\b/iu
/** Địa chỉ trang web in chìm trên video nền ("www.mediatinlanh.com"): không phải lời. */
const WEB_ADDRESS = /\bwww\.|\.(com|net|org|vn)\b/iu

/** Chữ OCR → các dòng lời: bỏ dòng rác (ít chữ cái, ký tự lẻ do hình nền), dòng bản quyền, gộp khoảng trắng. */
export function cleanOcrText(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').replace(STRAY_EDGES, '').trim())
    .filter((line) => {
      const letters = line.match(/\p{L}/gu)?.length ?? 0
      return letters >= 2 && letters / line.replace(/\s/g, '').length >= 0.6 && !COPYRIGHT_LINE.test(line) && !WEB_ADDRESS.test(line)
    })
    .join('\n')
}
