// "Lời tự động" (Daniel duyệt 18/12): đoán slide đang chiếu là TỰA ĐỀ / LỜI / HOME / KHÁC bằng luật, không dùng AI.
// Luật dựa trên slide thật của hội thánh (FreeShow + PowerPoint): tựa đề có dòng "Trình bày: …", lời 1–4 dòng câu,
// trang home có "Chương trình / Mục sư / Hội Thánh Tin Lành", câu hỏi giao lưu có "Câu 1 / Đáp án". Mục chương trình
// ("Cầu Nguyện Khai Lễ", "Đọc Kinh Thánh: Giăng 1: 1-14") hiện dải tên mục như tựa đề (Daniel chốt 23/12, trước đó ẩn).
// Trong slide tựa đề, dòng nào là thể loại / đơn ca / người hát / tên bài: titleParts.ts (từ khoá ở titleWords.ts, Daniel yêu cầu 25/12).
// Sai thì người vận hành bấm Tắt.
import { splitLyricLines, type ProjectorApp, type SlideKind } from './lyrics'
import { composeTitle, isAllCaps, isGroupName, isPersonName, isTitleCase, readParts, type TitleHints } from './titleParts'
import { fold } from './titleWords'

export interface SlideContext extends TitleHints {
  app: ProjectorApp
  /** PowerPoint: slide có ảnh lớn phủ ≥ 1/2 slide (thường là bìa chương trình). */
  graphic?: boolean
  /** FreeShow: loại show ('song' | 'presentation'). */
  category?: string | null
  /** FreeShow: slide đầu tiên của show. */
  isFirst?: boolean
  /** FreeShow: chữ tạm (Kinh Thánh, chữ gõ nhanh), không thuộc show nào. */
  temp?: boolean
}

/** Chữ kiểu bìa chương trình / trang home (xem ảnh mẫu Business/Img và show "CTTG"), đã bỏ dấu. */
const HOME_WORDS = /\b(chuong trinh|giang luan|dien gia|muc su|quan nhiem|hdct|hoi thanh tin lanh)\b|\bchu de\s*:/i
/** Câu hỏi giao lưu, đáp án (đã bỏ dấu). */
const QUIZ_LINE = /^(cau\s*\d+|dap an)\b/i
const CHOICE_LINE = /^[A-D][.)]\s/
/** Số thứ tự mục trong chương trình ("6. Đọc Kinh Thánh"). */
const ITEM_NUMBER = /^\d{1,2}[.)]\s+/
/** Mục chương trình không phải bài hát (đã bỏ dấu), đứng đầu slide. */
const SECTION =
  /^(cau nguyen|hiep nguyen|chao mung|loi chao|doc kinh thanh|gioi thieu|doc thu|dang hien|chuc phuoc|loi cam (on|ta)|cam ta|thong bao|khai le|chinh le|tat le|thanh nhac|thi ca|dien van|su diep|lam chung|tiec thanh|bai ca cam ta)\b/i
/** Tên show là tên buổi lễ, không phải tên bài hát ("CTTG 16-12", "Chương trình Giáng Sinh"). */
const PROGRAMME = /chuong trinh|\bcttg\b|\ble (tho|phuong)\b|\d{1,2}[-/.]\d{1,2}/i
const ENDS_WITH_PUNCTUATION = /[.,;:!?…]$/

const wordCount = (line: string) => line.split(' ').filter(Boolean).length
const isShort = (line: string) => wordCount(line) <= 10 && !ENDS_WITH_PUNCTUATION.test(line)
const isCased = (line: string) => isTitleCase(line) || isAllCaps(line)
const hasLabel = (line: string) => readParts([line])[0].role !== null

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
  return isCased(label)
}

/** Có nhãn kèm dấu ":" ("Biệt Thánh Ca: …", "Trình bày: …"): chắc chắn là tựa đề. */
const isMarked = (line: string) => line.includes(':') && hasLabel(line)

function looksLikeTitle(lines: string[], ctx: SlideContext): boolean {
  const inBody = ctx.category === 'song' && !ctx.isFirst
  const parts = readParts(lines)
  const others = parts.filter((part) => part.role === null).map((part) => part.text)
  // "Biệt Thánh Ca" / "Giê-xu Đấng Cứu Ân" / "Đơn ca", không cần dấu ":" (sửa 25/12: trước đó bị coi là lời, dồn 3 dòng thành 2).
  if (others.length < parts.length && lines.length <= 5 && others.length <= 3 && others.every(isShort)) {
    if (others.length <= 1 || others.every(isCased) || ctx.mainLine) return true
  }
  if (lines.length <= 3 && lines.some(isMarked)) return true
  if (!lines.every(isShort)) return false
  // Không có nhãn nào: 1 dòng to hẳn, hoặc có dòng là tên người / ban ("Đêm Huy Hoàng" / "Nam Ban").
  if (!inBody && lines.length >= 2 && lines.length <= 4) {
    if (ctx.mainLine) return true
    const people = lines.filter((line) => isGroupName(line) || isPersonName(line, true)).length
    if (people > 0 && people < lines.length && lines.every(isCased)) return true
  }
  if (lines.length > 2) return false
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
  if (isSection(lines, ctx) || (lines.length <= 3 && isMarked(lines[0]))) return 'title'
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
 * Tên bài (hoặc tên mục chương trình) + dòng phụ của slide tựa đề:
 * - "Đọc Kinh Thánh: Giăng 1: 1-14" → tên mục, dòng phụ là phần còn lại.
 * - Bài hát: tên bài to, dòng phụ "Biệt Thánh Ca · Đơn ca: Phúc Khang" (composeTitle), slide gõ thứ tự nào cũng vậy.
 */
export function parseTitle(text: string, hints: TitleHints = {}): { title: string; subtitle: string | null } {
  const lines = splitLyricLines(text)
  const [head, tail] = splitHead(lines[0] ?? '')
  if (SECTION.test(fold(head)) && !hasLabel(lines[0])) {
    return { title: head, subtitle: [tail, ...lines.slice(1)].filter(Boolean).join(' · ') || null }
  }
  const showName = hints.showName && !PROGRAMME.test(fold(hints.showName)) ? hints.showName : null
  return composeTitle(lines, { showName, mainLine: hints.mainLine })
}
