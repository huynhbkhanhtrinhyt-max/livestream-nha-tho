import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { CircleHelp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { PHONE_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'

/** Rời chuột chừng này mới ẩn: kịp đưa chuột từ dấu ? sang bảng để bấm nút trong đó. */
const CLOSE_DELAY_MS = 250

/**
 * Dấu ? hướng dẫn (Daniel chốt 22/12): máy tính rê chuột vào là hiện, rời ra là ẩn; điện thoại chạm để hiện, chạm ra ngoài
 * để ẩn. Bàn phím: Enter. Dùng Popover (không dùng Tooltip) vì trong bảng có nút bấm được và điện thoại không có rê chuột.
 */
export function HoverHelp({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const isPhone = useMediaQuery(PHONE_QUERY)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const enter = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    clearTimeout(timer.current)
    setOpen(true)
  }
  const leave = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-10 desk:size-8 text-muted-foreground"
          aria-label={label}
          onPointerEnter={enter}
          onPointerLeave={leave}
          // Chuột đã mở bảng bằng rê: bấm thêm không được làm bảng tắt.
          onClick={(e) => {
            if ((e.nativeEvent as globalThis.PointerEvent).pointerType === 'mouse') e.preventDefault()
          }}
        >
          <CircleHelp className="size-5" />
        </Button>
      </PopoverTrigger>
      {/* Máy tính: mở sang bên trái, cao hết màn hình nên laptop 768px vẫn thấy đủ các bước. */}
      <PopoverContent
        side={isPhone ? 'bottom' : 'left'}
        align="start"
        collisionPadding={8}
        className="max-h-(--radix-popover-content-available-height) w-[min(92vw,28rem)] overflow-y-auto"
        onPointerEnter={enter}
        onPointerLeave={leave}
        // Rê chuột qua không được cướp con trỏ của ô đang gõ.
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}
