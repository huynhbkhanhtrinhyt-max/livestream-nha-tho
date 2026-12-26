import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  canZoomIn: boolean
  canZoomOut: boolean
  onZoom: (zoom: 'in' | 'out') => void
}

/** Phóng to / thu nhỏ slide trong bảng slide (Daniel chốt 26/12): chỉ đổi cỡ trên máy này, không đổi gì trên live. */
export function SlideSizeControl({ canZoomIn, canZoomOut, onZoom }: Props) {
  return (
    <div className="ml-auto flex items-center gap-1" role="group" aria-label="Cỡ slide trong bảng">
      <span className="mr-1 text-sm text-muted-foreground">Cỡ slide</span>
      <Button variant="outline" size="icon" className="size-10" disabled={!canZoomOut} aria-label="Thu nhỏ slide" title="Slide nhỏ lại, thấy nhiều slide hơn" onClick={() => onZoom('out')}>
        <Minus />
      </Button>
      <Button variant="outline" size="icon" className="size-10" disabled={!canZoomIn} aria-label="Phóng to slide" title="Slide to lên, dễ đọc hơn" onClick={() => onZoom('in')}>
        <Plus />
      </Button>
    </div>
  )
}
