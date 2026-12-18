import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'
import { CopyButton } from '../CopyButton'

/** Cách nối thêm máy trình chiếu: PowerPoint tải 1 file, FreeShow máy chủ tự tìm. Chưa có máy nào thì mở sẵn. */
export function AddProjectorHelp({ lanUrl, defaultOpen }: { lanUrl: string; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const downloadUrl = `${lanUrl}/gui-loi-bai-hat.cmd`

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-md border">
      <CollapsibleTrigger className="flex min-h-10 w-full items-center justify-between px-3 text-sm font-medium">
        Thêm máy trình chiếu
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 px-3 pb-3 text-sm">
        <div className="space-y-1.5">
          <p className="font-medium">Máy dùng PowerPoint (cùng wifi)</p>
          <p className="text-muted-foreground">Mở link này trên máy đó, tải về rồi bấm đúp file vừa tải. Lần đầu nhập mã PIN.</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded bg-muted px-2 py-1 text-xs">{downloadUrl}</code>
            <CopyButton text={downloadUrl} small />
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="font-medium">Máy dùng FreeShow (cùng wifi)</p>
          <p className="text-muted-foreground">
            Không cần cài gì. Trong FreeShow mở tab Stage, có sẵn 1 màn hình Stage không đặt mật khẩu. Máy live tự tìm mỗi
            phút; muốn tìm ngay thì bấm "Tìm máy FreeShow".
          </p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
