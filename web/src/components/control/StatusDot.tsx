import { cn } from '@/lib/utils'
import { TONE_BG, type Tone } from './tone'

/** Chấm màu trạng thái. Luôn đặt cạnh chữ mô tả, không dùng màu một mình. */
export function StatusDot({ tone, pulse = false, className }: { tone: Tone; pulse?: boolean; className?: string }) {
  return (
    <span className={cn('relative inline-flex size-2.5 shrink-0 rounded-full', TONE_BG[tone], className)}>
      {pulse && <span className={cn('absolute inset-0 animate-ping rounded-full opacity-60', TONE_BG[tone])} />}
    </span>
  )
}
