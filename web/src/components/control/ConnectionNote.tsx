import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { StatusDot } from './StatusDot'
import { TONE_TEXT } from './tone'

/** `lost` = mất kết nối (đỏ) · `weak` = kết nối kém (vàng). */
export type ConnectionTone = 'lost' | 'weak'

const DOT = { lost: 'live', weak: 'warn' } as const
const TEXT = { lost: TONE_TEXT.live, weak: TONE_TEXT.warn } as const

interface Props {
  tone: ConnectionTone
  children: ReactNode
  /** Chữ nhỏ 75% (dùng trong ô cảnh, nơi chữ chính đã nhỏ). */
  compact?: boolean
  className?: string
}

/**
 * Dòng báo mất kết nối (đỏ) / kết nối kém (vàng): chấm màu + chữ. Luôn có chữ nói rõ việc gì và nên làm gì,
 * không chỉ dùng màu. Chỉ hiện khi có sự cố; mọi thứ ổn hoặc chưa dùng thì không hiện gì.
 */
export function ConnectionNote({ tone, children, compact = false, className }: Props) {
  return (
    <p
      role={tone === 'lost' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-1.5 font-medium text-pretty',
        compact ? 'text-[0.75em] leading-tight' : 'text-sm',
        TEXT[tone],
        className,
      )}
    >
      <StatusDot tone={DOT[tone]} className={cn('shrink-0', compact ? 'mt-[0.33em] size-1.5' : 'mt-[5px]')} />
      <span className="min-w-0">{children}</span>
    </p>
  )
}
