import { toast } from 'sonner'

const FALLBACK = 'Có lỗi, hãy thử lại'
/** Lỗi kèm cách chỉnh thì phải đủ lâu để đọc và mở đúng chỗ. */
const HOW_TO_MS = 15_000

/**
 * Hiện lỗi từ service bằng toast (câu đã là tiếng Việt đời thường). Lỗi nhiều dòng: dòng đầu là lỗi, các dòng sau là cách chỉnh, chữ nhỏ
 * in nghiêng ở dưới (Daniel chốt 26/12).
 */
export function toastError(error: unknown, fallback: string = FALLBACK): void {
  const [title, ...howTo] = (error instanceof Error ? error.message : fallback).split('\n')
  if (howTo.length === 0) toast.error(title)
  else toast.error(title, { duration: HOW_TO_MS, description: <span className="block text-[13px] leading-snug whitespace-pre-line italic">{howTo.join('\n')}</span> })
}
