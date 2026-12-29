import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Minus, Plus, type LucideIcon } from 'lucide-react'
import { MAX_SOURCE_ZOOM, MIN_ZOOM, nextZoom, type Look, type SourceZoomBody } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { ACTION, TOOL } from './compact'

interface Props {
  /** Tên nguồn (cho trình đọc màn hình). */
  name: string
  /** Phần trăm đang phóng, 100–400. */
  zoom: number
  disabled: boolean
  onZoom: (body: SourceZoomBody) => void
}

/** Zoom gần / xa 1 nguồn ngay trên sóng (Daniel chốt 25/12): [−] 180% [+]. */
export function ZoomControl({ name, zoom, disabled, onZoom }: Props) {
  return (
    <div className="flex shrink-0 items-center gap-1 desk:gap-0.5" role="group" aria-label={`Zoom ${name}`}>
      <Button
        variant="outline"
        size="icon"
        className={TOOL}
        disabled={disabled || zoom <= MIN_ZOOM}
        aria-label={`${name}: xa ra`}
        title="Xa ra"
        onClick={() => onZoom({ zoom: nextZoom(zoom, -1) })}
      >
        <Minus />
      </Button>
      <span className="w-12 text-center text-sm font-semibold tabular-nums desk:w-10 desk:text-xs">{zoom}%</span>
      <Button
        variant="outline"
        size="icon"
        className={TOOL}
        disabled={disabled || zoom >= MAX_SOURCE_ZOOM}
        aria-label={`${name}: gần lại`}
        title="Gần lại"
        onClick={() => onZoom({ zoom: nextZoom(zoom, 1) })}
      >
        <Plus />
      </Button>
    </div>
  )
}

const LOOKS: Array<{ look: Look; label: string; icon: LucideIcon }> = [
  { look: 'left', label: 'trái', icon: ArrowLeft },
  { look: 'up', label: 'trên', icon: ArrowUp },
  { look: 'down', label: 'dưới', icon: ArrowDown },
  { look: 'right', label: 'phải', icon: ArrowRight },
]

/** Hàng mũi tên dời chỗ nhìn, chỉ hiện khi đang phóng to. */
export function LookRow({ name, zoom, disabled, onZoom }: Props) {
  if (zoom <= MIN_ZOOM) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t px-3 py-2 desk:py-1" role="group" aria-label={`Dời chỗ nhìn của ${name}`}>
      <span className="mr-1 text-sm text-muted-foreground desk:text-xs">Nhìn sang:</span>
      {LOOKS.map(({ look, label, icon: Icon }) => (
        <Button key={look} variant="outline" size="icon" className={TOOL} disabled={disabled} aria-label={`Nhìn sang ${label}`} title={`Nhìn sang ${label}`} onClick={() => onZoom({ look })}>
          <Icon />
        </Button>
      ))}
      <Button variant="outline" className={`${ACTION} ml-auto`} disabled={disabled} onClick={() => onZoom({ zoom: MIN_ZOOM })}>
        Về 100%
      </Button>
    </div>
  )
}
