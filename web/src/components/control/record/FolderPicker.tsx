import { useState } from 'react'
import { FolderOpen, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { recordService } from '@/services/serviceFactory'

interface Props {
  id: string
  value: string
  onChange: (folder: string) => void
  /** Hộp chọn thư mục của Windows hiện trên màn hình máy chính nên chỉ máy chính có nút [Chọn thư mục…]. */
  isMainPc: boolean
  placeholder?: string
}

/** Ô đường dẫn thư mục + nút [Chọn thư mục…] (dùng ở Cài đặt và hộp "Lưu bản ghi ở đâu?"). */
export function FolderPicker({ id, value, onChange, isMainPc, placeholder = 'Vd: D:\\Video Nha Tho' }: Props) {
  const [picking, setPicking] = useState(false)
  const pick = async () => {
    setPicking(true)
    try {
      const folder = await recordService.pickFolder()
      if (folder) onChange(folder)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không mở được hộp chọn thư mục')
    } finally {
      setPicking(false)
    }
  }

  return (
    <div className="flex gap-2">
      <Input id={id} className="h-10" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      {isMainPc && (
        <Button type="button" variant="outline" className="h-10 shrink-0" disabled={picking} onClick={() => void pick()}>
          {picking ? <Loader2 className="animate-spin" /> : <FolderOpen />} Chọn thư mục…
        </Button>
      )}
    </div>
  )
}
