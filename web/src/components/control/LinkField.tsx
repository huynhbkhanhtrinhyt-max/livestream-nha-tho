import { Check, Copy } from 'lucide-react'
import { useCopy } from '@/hooks/useCopy'
import { cn } from '@/lib/utils'

/** Link nằm trong 1 ô như thanh địa chỉ (Daniel chốt 26/12): bấm chỗ nào trong ô cũng sao chép, biểu tượng đổi thành ✓. */
export function LinkField({ url, label }: { url: string; label: string }) {
  const { copied, copy } = useCopy(url)
  const Icon = copied ? Check : Copy

  return (
    <button
      type="button"
      aria-label={`${label}: ${url}`}
      title={label}
      disabled={!url}
      className="group flex h-12 w-full max-w-xl items-center gap-2 rounded-lg border bg-muted/40 pr-1.5 pl-4 text-left transition-colors hover:border-zinc-400 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      onClick={() => void copy()}
    >
      <code className="min-w-0 flex-1 truncate text-lg font-semibold sm:text-xl">{url}</code>
      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors group-hover:bg-background group-hover:text-foreground', copied && 'text-green-600 group-hover:text-green-600 dark:text-green-400 dark:group-hover:text-green-400')}>
        <Icon className="size-5" />
      </span>
    </button>
  )
}
