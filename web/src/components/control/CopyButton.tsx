import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCopy } from '@/hooks/useCopy'

interface Props {
  text: string
  small?: boolean
  className?: string
  /** Chỉ hiện biểu tượng (nằm sát link); đây là câu cho trình đọc màn hình và lúc rê chuột. */
  iconLabel?: string
}

/** Nút [Sao chép]. */
export function CopyButton({ text, small = false, className, iconLabel }: Props) {
  const { copied, copy } = useCopy(text)
  const Icon = copied ? Check : Copy

  if (iconLabel) {
    return (
      <Button type="button" variant="ghost" size="icon" className={className ?? 'size-8'} aria-label={iconLabel} title={iconLabel} onClick={() => void copy()} disabled={!text}>
        <Icon className={copied ? 'text-green-600 dark:text-green-400' : undefined} />
      </Button>
    )
  }
  return (
    <Button
      type="button"
      variant={small ? 'ghost' : 'default'}
      size={small ? 'xs' : 'lg'}
      className={className}
      onClick={() => void copy()}
      disabled={!text}
    >
      <Icon />
      {copied ? 'Đã sao chép' : 'Sao chép'}
    </Button>
  )
}
