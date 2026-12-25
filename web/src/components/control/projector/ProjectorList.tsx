import { X } from 'lucide-react'
import type { ProjectorView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { StatusDot } from '../StatusDot'
import { TONE_TEXT } from '../tone'
import { APP_LABEL, projectorStatus, slideSummary } from './projectorText'

interface Props {
  projectors: ProjectorView[]
  activeId: string | null
  /** Máy đang chọn có hiện lên hình thật không (cách hiện khác Tắt): không thì không được ghi "LÊN HÌNH". */
  onAir: boolean
  disabled: boolean
  onSelect: (id: string) => void
  onRemove: (id: string) => void
}

/** Lưới cột: chọn · máy · phần mềm · đang chiếu. Điện thoại: tên + trạng thái 1 dòng, đang chiếu dòng dưới. */
const ROW = 'grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-0.5 sm:grid-cols-[3.25rem_1.3fr_1fr_1.5fr_2rem]'

/**
 * Bảng máy trình chiếu (Daniel chốt 18/12): bấm 1 dòng để đưa máy đó lên hình live. Máy đã mất liên lạc có nút gỡ.
 */
export function ProjectorList({ projectors, activeId, onAir, disabled, onSelect, onRemove }: Props) {
  return (
    <div role="radiogroup" aria-label="Máy lên hình" className="overflow-hidden rounded-md border">
      <div className={cn(ROW, 'hidden bg-muted/60 px-3 py-2 text-xs font-medium text-muted-foreground sm:grid')}>
        <span>Lên hình</span>
        <span>Máy</span>
        <span>Phần mềm</span>
        <span>Đang chiếu</span>
        <span className="w-8" />
      </div>
      {projectors.map((p) => {
        const selected = p.id === activeId
        const status = projectorStatus(p)
        return (
          <div
            key={p.id}
            role="radio"
            aria-checked={selected}
            tabIndex={0}
            onClick={() => !disabled && onSelect(p.id)}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
                e.preventDefault()
                onSelect(p.id)
              }
            }}
            className={cn(
              ROW,
              'min-h-12 cursor-pointer border-t px-3 py-2 text-sm max-sm:nth-2:border-t-0',
              !selected && 'hover:bg-muted/40',
              selected && 'ring-1 ring-inset',
              selected && (onAir ? 'bg-red-50 ring-red-600/40 dark:bg-red-950/40' : 'bg-muted/60 ring-zinc-400/60'),
              !p.online && 'text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'flex size-5 items-center justify-center rounded-full border-2',
                !selected ? 'border-zinc-300 dark:border-zinc-600' : onAir ? 'border-red-600' : 'border-primary',
              )}
            >
              {selected && <span className={cn('size-2.5 rounded-full', onAir ? 'bg-red-600' : 'bg-primary')} />}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium text-foreground">{p.name}</span>
              <span className={cn('flex items-center gap-1.5 text-xs', TONE_TEXT[status.tone])}>
                <StatusDot tone={status.tone} className="size-2" /> {status.text}
                <span className="text-muted-foreground sm:hidden">· {APP_LABEL[p.app]}</span>
              </span>
            </span>
            <span className="hidden sm:block">{APP_LABEL[p.app]}</span>
            <span className="col-span-2 col-start-2 row-start-2 min-w-0 truncate text-xs text-muted-foreground sm:col-span-1 sm:col-start-auto sm:row-start-auto sm:text-sm">
              {selected && p.online && (
                <span className={cn('mr-1.5 font-semibold', onAir ? 'text-red-600 dark:text-red-400' : 'text-foreground')}>{onAir ? 'LÊN HÌNH ·' : 'Đang chọn ·'}</span>
              )}
              {slideSummary(p)}
            </span>
            <span className="col-start-3 row-start-1 w-8 sm:col-start-auto sm:row-start-auto">
              {!p.online && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={`Gỡ ${p.name} khỏi danh sách`}
                  disabled={disabled}
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove(p.id)
                  }}
                >
                  <X />
                </Button>
              )}
            </span>
          </div>
        )
      })}
    </div>
  )
}
