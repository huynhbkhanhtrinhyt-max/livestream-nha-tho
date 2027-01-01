import { useState } from 'react'
import { ChevronDown, LoaderCircle, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from '../ConfirmAction'
import { StatusDot } from '../StatusDot'

interface Props {
  /** Vì sao phải chỉnh. */
  title: string
  /** FreeShow đang chiếu: chỉnh là mất slide khoảng 10 giây nên phải hỏi lại. */
  showing: boolean
}

/**
 * Khung báo FreeShow cần chỉnh (Daniel chốt 26/12): câu báo bên trái, nút bên phải, Note bấm mới mở. Bấm 1 lần là phần mềm bật API (bảng slide,
 * phím ← →) và, trên máy 1 màn hình, đặt cửa sổ chiếu ra ngoài màn hình (không thì FreeShow báo "Could not show output window on current
 * display"). Note ghi rõ đổi gì, ở đâu, để người vận hành biết và tự đổi lại được; tên nút theo FreeShow 1.6.8.
 */
export function FreeshowFix({ title, showing }: Props) {
  const { busy, run } = useRunAction()
  const [open, setOpen] = useState(false)
  const fix = () => void run('fix', () => controlService.fixFreeshow(), 'Đã chỉnh xong. Chờ FreeShow mở lại, khoảng 10 giây là có bảng slide.')
  const button = (
    <Button className="h-10 desk:h-8 max-sm:w-full" disabled={busy !== null} onClick={showing ? undefined : fix}>
      {busy ? <LoaderCircle className="animate-spin" /> : <Wrench />} {busy ? 'Đang chỉnh FreeShow…' : 'Chỉnh giúp FreeShow'}
    </Button>
  )

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="w-full rounded-md border bg-muted/40 px-3 py-2.5 text-sm">
      <div className="flex items-center gap-x-4 gap-y-2 max-sm:flex-wrap">
        <div className="min-w-0 flex-1 max-sm:basis-full">
          <p className="flex items-start gap-2 font-medium" role="status">
            <StatusDot tone="warn" className="mt-[5px]" /> <span className="min-w-0">{title}</span>
          </p>
          <CollapsibleTrigger className="mt-0.5 ml-4.5 inline-flex items-center gap-1 rounded-sm text-[13px] text-muted-foreground italic hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            Note: nút này đổi gì? <ChevronDown className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
          </CollapsibleTrigger>
        </div>
        {showing ? (
          <ConfirmAction
            title="FreeShow đang chiếu. Chỉnh ngay?"
            description="FreeShow sẽ đóng rồi mở lại, khoảng 10 giây. Lúc đó máy chiếu và live không có slide, mở lại xong thì bấm chiếu lại."
            confirmLabel="Chỉnh ngay"
            onConfirm={fix}
          >
            {button}
          </ConfirmAction>
        ) : (
          button
        )}
      </div>
      <CollapsibleContent className="mt-2 border-t pt-2 text-[13px] leading-snug text-muted-foreground italic">
        <ul className="list-disc space-y-1 pl-5">
          <li>FreeShow tự lưu, đóng rồi mở lại, khoảng 10 giây.</li>
          <li>Bật API: Settings (Cài đặt) → Connection (Kết nối) → API.</li>
          <li>
            Máy 1 màn hình: bấm chuột phải nút Present (góc trên bên phải) → Choose screen (Chọn màn hình) → Can&apos;t find the display? → Position (Vị trí): ô X thành 10000. Slide lên thẳng live, không che màn hình này.
          </li>
          <li>Có máy chiếu: bấm phím Windows + P → Extend (Mở rộng) trước, rồi hãy bấm nút này. Không đổi gì khác.</li>
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
