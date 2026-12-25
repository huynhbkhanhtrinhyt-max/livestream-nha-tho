/** Màu trạng thái: đỏ = đang phát/lỗi, xanh = tốt, hổ phách = đang chờ/chậm, xám = tắt. */
export type Tone = 'live' | 'ok' | 'warn' | 'off'

export const TONE_BG: Record<Tone, string> = {
  live: 'bg-red-600',
  ok: 'bg-green-600',
  warn: 'bg-amber-500',
  off: 'bg-zinc-400',
}

export const TONE_TEXT: Record<Tone, string> = {
  live: 'text-red-600 dark:text-red-400',
  ok: 'text-green-700 dark:text-green-400',
  warn: 'text-amber-600 dark:text-amber-400',
  off: 'text-zinc-500 dark:text-zinc-400',
}
