import { useEffect, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { toast } from 'sonner'
import type { SlideStyle, SlideStyleState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { STORAGE_KEYS } from '@/config'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { STYLE_HINT, STYLE_LABEL, STYLES, styleNow } from './slideStyleText'

/**
 * Đang chiếu PowerPoint kiểu nào + bấm để đổi (Daniel chốt 1/1/2027, ngay trên thẻ Thiết bị trình chiếu). Cùng 1 lựa chọn với Cài đặt. Máy yếu thì báo 1 lần cho
 * người dùng biết vì sao chữ không chạy hiệu ứng.
 */
export function SlideStylePicker({ style }: { style: SlideStyleState }) {
  const [open, setOpen] = useState(false)
  const { busy, run } = useRunAction()
  const weak = style.choice === 'auto' && style.now === 'light' && !style.today

  useEffect(() => {
    if (!weak || localStorage.getItem(STORAGE_KEYS.lightSeen)) return
    localStorage.setItem(STORAGE_KEYS.lightSeen, '1')
    toast.info('Máy này cấu hình nhẹ nên PowerPoint chiếu bằng ảnh cho mượt', { description: 'Chuyển slide mờ dần, chữ không chạy hiệu ứng. Chơi game thì nên mở bằng PowerPoint.', duration: 12_000 })
  }, [weak])

  const pick = (slideStyle: SlideStyle) => {
    setOpen(false)
    void run(
      'style',
      async () => {
        if (style.today) await controlService.setLightToday(false)
        await controlService.saveSettings({ slideStyle })
      },
      'Đã đổi kiểu chiếu, có tác dụng từ lần bấm chiếu sau',
    )
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Kiểu chiếu:</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-9 px-2.5 font-semibold desk:h-7 desk:text-[13px]" disabled={busy !== null} aria-label={`Kiểu chiếu PowerPoint: ${styleNow(style)}. Bấm để đổi`}>
            {styleNow(style)} <ChevronDown className="opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" collisionPadding={8} className="w-[min(92vw,20rem)] p-1">
          {STYLES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === style.choice}
              className="flex w-full items-start gap-2 rounded-sm p-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
              onClick={() => pick(value)}
            >
              <Check className={cn('mt-0.5 size-4 shrink-0', value !== style.choice && 'invisible')} />
              <span>
                <span className="block text-sm font-medium">{STYLE_LABEL[value]}</span>
                <span className="block text-xs text-muted-foreground">{STYLE_HINT[value]}</span>
              </span>
            </button>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  )
}
