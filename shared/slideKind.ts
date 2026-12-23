// "Lời tự động" (Daniel duyệt 18/12): đoán slide đang chiếu là TỰA ĐỀ / LỜI / HOME / KHÁC bằng luật, không dùng AI.
// Luật dựa trên slide thật của hội thánh (FreeShow + PowerPoint): tựa đề có dòng "Trình bày: …", lời 1–4 dòng câu,
// trang home có "Chương trình / Mục sư / Hội Thánh Tin Lành", câu hỏi giao lưu có "Câu 1 / Đáp án". Mục chương trình
// ("Cầu Nguyện Khai Lễ", "Đọc Kinh Thánh: Giăng 1: 1-14") hiện dải tên mục như tựa đề (Daniel chốt 23/12, trước đó ẩn).
// Sai thì người vận hành bấm "Ẩn slide này".
import { splitLyricLines, type ProjectorApp, type SlideKind } from './lyrics'

export interface SlideContext {
  app: ProjectorApp
  /** PowerPoint: slide có ảnh lớn phủ ≥ 1/2 slide (thường là bìa chương trình). */
  graphic?: boolean
  /** FreeShow: tên show (thường là tên bài hát) và loại show ('song' | 'presentation'). */
  showName?: string | null
  category?: string | null
  /** FreeShow: slide đầu tiên của show. */
  isFirst?: boolean
  /** FreeShow: chữ tạm (Kinh Thánh, chữ gõ nhanh), không thuộc show nào. */
  temp?: boolean
}

/**
 * Bỏ dấu tiếng Việt, giữ hoa/thường. Các luật chữ bên dưới so trên chữ đã bỏ dấu: chữ đọc từ hình HDMI (OCR) hay mất dấu
 * ("Trinh bay:", "CHUONG TRINH") mà vẫn phải nhận ra (22/12).
 */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')

/** Chữ kiểu bìa chương trình / trang home (xem ảnh mẫu Business/Img và show "CTTG"), đã bỏ dấu. */
const HOME_WORDS = /\b(chuong trinh|giang luan|dien gia|muc su|quan nhiem|hdct|hoi thanh tin lanh)\b|\bchu de\s*:/i
/** Câu hỏi giao lưu, đáp án (đã bỏ dấu). */
const QUIZ_LINE = /^(cau\s*\d+|dap an)\b/i
const CHOICE_LINE = /^[A-D][.)]\s/
/** Số thứ tự mục trong chương trình ("6. Đọc Kinh Thánh"). */
const ITEM_NUMBER = /^\d{1,2}[.)]\s+/
/**
 * Dòng ghi người trình bày / thể loại ở slide tựa đề (đã bỏ dấu): "Trình bày: Ngọc Trinh", "Biệt Thánh Ca:",
 * "Thánh ca 547:", "Thánh Ca 53 & 54:", "Tôn Vinh Chúa Hằng Hữu 16:", "Liên khúc:", "Diễn Văn II:", "Sứ Điệp Giáng Sinh:".
 */
const TITLE_MARK =
  /^(\d{1,2}[.)]\s+)?(trinh bay|biet thanh ca|thanh ca|ton vinh chua hang huu|top ca|don ca|song ca|hop xuong|ban hat|ca doan|lien khuc|dien van|thi ca|su diep( giang sinh)?)(\s+[\divx]+)?(\s*&\s*\d+)?\s*:/i
/** Mục chương trình không phải bài hát (đã bỏ dấu), đứng đầu slide. */
const SECTION =
  /^(cau nguyen|hiep nguyen|chao mung|loi chao|doc kinh thanh|gioi thieu|doc thu|dang hien|chuc phuoc|loi cam (on|ta)|cam ta|thong bao|khai le|chinh le|tat le|thanh nhac|thi ca|dien van|su diep|lam chung|tiec thanh|bai ca cam ta)\b/i
/** Dòng cuối ghi người / ban phụ trách (đã bỏ dấu), không phải phần tiếp của tên bài. */
const PERFORMER =
  /^(trinh bay|(toan|nam) ban|ban (nhac|hat|thieu|thanh|trung|phu|trang)|lop|co|anh|chi|ong|ba|cs|ms|muc su|chap su|hoi chung|huong dan|ca doan)\b/i
const isTitleMark = (line: string) => TITLE_MARK.test(fold(line))
const ENDS_WITH_PUNCTUATION = /[.,;:!?…]$/

const wordCount = (line: string) => line.split(' ').filter(Boolean).length
const isAllCaps = (line: string) => /\p{L}/u.test(line) && line === line.toLocaleUpperCase('vi')
/** Mọi từ đều viết hoa chữ đầu ("Lời Cảm Ơn & Thông Báo"): kiểu tên bài, tên mục; lời hát chỉ viết hoa đầu câu. */
const isTitleCase = (line: string) => line.split(' ').every((word) => /^[^\p{L}]*(\p{Lu}|$)/u.test(word))

/** "Đọc Kinh Thánh: Giăng 1: 1-14" → ["Đọc Kinh Thánh", "Giăng 1: 1-14"] (đã bỏ số thứ tự mục). */
function splitHead(line: string): [head: string, tail: string] {
  const clean = line.replace(ITEM_NUMBER, '').replace(/^["“”]([^"“”]+)["“”]/, '$1')
  const at = clean.indexOf(':')
  return at < 0 ? [clean, ''] : [clean.slice(0, at).trim(), clean.slice(at + 1).trim()]
}

/** Slide tên mục chương trình: 1–3 dòng, dòng đầu là tên mục viết hoa từng từ. Lời giữa bài hát thì không tính. */
function isSection(lines: string[], ctx: SlideContext): boolean {
  if (lines.length === 0 || lines.length > 3 || (ctx.category === 'song' && !ctx.isFirst)) return false
  const [head] = splitHead(lines[0])
  if (!SECTION.test(fold(head)) || wordCount(head) > 12) return false
  // Có dấu ":" là nhãn mục, chỉ cần tên mục viết hoa ("Cầu Nguyện chung, hát “Tôn Vinh Chân Thần”:").
  const label = lines[0].includes(':') ? head.split(' ').slice(0, 2).join(' ') : head
  return isTitleCase(label) || isAllCaps(label)
}

function looksLikeTitle(lines: string[], ctx: SlideContext): boolean {
  if (lines.some(isTitleMark)) return true
  if (lines.length > 2 || lines.some((line) => ENDS_WITH_PUNCTUATION.test(line))) return false
  // FreeShow: slide đầu của bài hát, 1–2 dòng ngắn không có dấu câu ("Yêu Là Khi" / "Thanh Hải - Ngọc Trinh").
  if (ctx.app === 'freeshow' && ctx.isFirst && ctx.category === 'song' && wordCount(lines[0]) <= 6) return true
  // Tên bài viết IN HOA, ngắn.
  return isAllCaps(lines[0]) && wordCount(lines[0]) <= 6 && (lines.length === 1 || wordCount(lines[1]) <= 6)
}

/** Loại slide ở chế độ "Lời tự động". */
export function classifySlide(text: string, ctx: SlideContext): SlideKind {
  const lines = splitLyricLines(text)
  if (ctx.app === 'powerpoint' && ctx.graphic) return 'home'
  if (lines.length === 0) return 'empty'
  if (ctx.temp) return 'other'
  // Trước luật bìa: "Cầu Nguyện Khai Lễ: Mục Sư Chủ Lễ", "Diễn Văn I: …" có chữ "Mục Sư" mà không phải bìa.
  if (isSection(lines, ctx) || (lines.length <= 3 && isTitleMark(lines[0]))) return 'title'
  // Giữa bài hát mà có chữ "chương trình", "mục sư" thì vẫn là lời (sửa 24/12); bìa chỉ nằm ở slide đầu hoặc ngoài bài hát.
  if (!(ctx.category === 'song' && !ctx.isFirst) && HOME_WORDS.test(fold(text))) return 'home'
  if (lines.some((line) => QUIZ_LINE.test(fold(line))) || lines.filter((line) => CHOICE_LINE.test(line)).length >= 2) {
    return 'other'
  }
  if (looksLikeTitle(lines, ctx)) return 'title'
  const inSong = ctx.app === 'freeshow' && ctx.category === 'song'
  if (lines.length === 1 && !inSong) {
    // Ngoài bài hát, 1 dòng viết hoa từng từ, không dấu câu: tên bài / tên mục ("Đêm Huy Hoàng"). Dòng rất ngắn khác thì ẩn.
    const words = wordCount(lines[0])
    if (words >= 2 && words <= 6 && isTitleCase(lines[0]) && !ENDS_WITH_PUNCTUATION.test(lines[0])) return 'title'
    if (words <= 3) return 'other'
  }
  return 'lyrics'
}

/**
 * Tách tên bài (hoặc tên mục chương trình) và dòng phụ từ slide tựa đề:
 * - "Trình bày: …" là dòng phụ, còn lại là tên bài. Không có tên → dùng tên show FreeShow.
 * - "Thánh Ca 569: HA-LÊ-LU-GIA" / "Diễn Văn I: …" + người phụ trách → tên bài, dòng phụ "Thánh Ca 569 · Toàn Ban".
 * - "Đọc Kinh Thánh: Giăng 1: 1-14" → tên mục, dòng phụ là phần còn lại.
 */
export function parseTitle(text: string, showName?: string | null): { title: string; subtitle: string | null } {
  const lines = splitLyricLines(text)
  const join = (parts: string[]) => parts.filter(Boolean).join(' · ') || null
  const markAt = lines.findIndex(isTitleMark)
  if (markAt < 0) {
    const [head, tail] = splitHead(lines[0] ?? '')
    if (SECTION.test(fold(head))) return { title: head, subtitle: join([tail, ...lines.slice(1)]) }
    return { title: lines[0] || showName || '', subtitle: lines[1] ?? null }
  }
  const mark = lines[markAt]
  const rest = lines.filter((_, i) => i !== markAt)
  if (/^trinh bay/i.test(fold(mark))) {
    const title = rest.join(' ') || showName || mark
    return { title, subtitle: title === mark ? null : mark }
  }
  const [head, tail] = splitHead(mark)
  const last = rest.at(-1)
  const performer = last && (tail || rest.length > 1) && (tail || PERFORMER.test(fold(last))) ? rest.pop() : undefined
  const title = [tail, ...rest].filter(Boolean).join(' ') || showName || head
  return { title, subtitle: title === head ? (performer ?? null) : join([head, performer ?? '']) }
}
