// "Lời tự động" (Daniel duyệt 18/12): đoán slide đang chiếu là TỰA ĐỀ / LỜI / HOME / KHÁC bằng luật, không dùng AI.
// Luật dựa trên slide thật của hội thánh (FreeShow + PowerPoint): tựa đề có dòng "Trình bày: …", lời 1–4 dòng câu,
// trang home có "Chương trình / Mục sư / Hội Thánh Tin Lành", câu hỏi giao lưu có "Câu 1 / Đáp án". Sai thì người
// vận hành bấm "Ẩn slide này".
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
/**
 * Dòng ghi người trình bày / thể loại ở slide tựa đề (đã bỏ dấu): "Trình bày: Ngọc Trinh", "Biệt Thánh Ca:",
 * "Thánh ca 547:", "Tôn Vinh Chúa Hằng Hữu 16:", "Liên khúc:".
 */
const TITLE_MARK =
  /^(trinh bay|biet thanh ca|thanh ca|ton vinh chua hang huu|top ca|don ca|song ca|hop xuong|ban hat|ca doan|lien khuc)(\s+\d+)?\s*:/i
const isTitleMark = (line: string) => TITLE_MARK.test(fold(line))
const ENDS_WITH_PUNCTUATION = /[.,;:!?…]$/

const wordCount = (line: string) => line.split(' ').filter(Boolean).length
const isAllCaps = (line: string) => /\p{L}/u.test(line) && line === line.toLocaleUpperCase('vi')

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
  if (HOME_WORDS.test(fold(text))) return 'home'
  if (lines.some((line) => QUIZ_LINE.test(fold(line))) || lines.filter((line) => CHOICE_LINE.test(line)).length >= 2) {
    return 'other'
  }
  if (looksLikeTitle(lines, ctx)) return 'title'
  // Slide 1 dòng rất ngắn ngoài bài hát: tiêu đề mục chương trình ("Chào Mừng", "Cầu Nguyện").
  const inSong = ctx.app === 'freeshow' && ctx.category === 'song'
  if (lines.length === 1 && wordCount(lines[0]) <= 3 && !inSong) return 'other'
  return 'lyrics'
}

/**
 * Tách tên bài và dòng phụ từ slide tựa đề. Dòng có "Trình bày: …" là dòng phụ, còn lại là tên bài.
 * Chỉ có dòng "Liên khúc:" / "Trình bày: …" mà không có tên → dùng tên show FreeShow.
 */
export function parseTitle(text: string, showName?: string | null): { title: string; subtitle: string | null } {
  const lines = splitLyricLines(text)
  const mark = lines.find(isTitleMark) ?? null
  const rest = lines.filter((line) => line !== mark)
  const subtitle = mark ? mark.replace(/\s*:\s*$/, '') : (rest[1] ?? null)
  const title = (mark ? rest.join(' ') : rest[0]) || showName || subtitle || ''
  return { title, subtitle: title === subtitle ? null : subtitle }
}
