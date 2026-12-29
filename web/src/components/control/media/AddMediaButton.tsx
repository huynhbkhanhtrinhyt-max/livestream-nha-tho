import { useRef, useState } from 'react'
import { ImagePlus, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'
import type { MediaAdded } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { resizeForShow } from '@/lib/resizeImage'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ACTION } from '../sources/compact'
import { announceAdded } from './announceAdded'

/** Ảnh: thu vừa khung 1080p và dựng thẳng (ảnh điện thoại hay bị nằm ngang trong OBS). Ảnh động và video thì gửi nguyên. */
const prepare = (file: File): Promise<Blob> => (file.type.startsWith('image/') && file.type !== 'image/gif' ? resizeForShow(file) : Promise.resolve(file))

/**
 * Nút [Ảnh / video] (Daniel chốt 26/12): chọn 1 hay nhiều file trên máy tính hoặc điện thoại → chép vào máy chính → tự thêm nguồn
 * vào cảnh đang phát và chiếu luôn (chọn nhiều file thì chiếu file đầu), không phải vào OBS. Đang phát sóng thì để ẩn, hỏi bằng nút [Chiếu ngay].
 */
export function AddMediaButton({ className }: { className?: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<string | null>(null)

  const add = async (files: File[]) => {
    const added: MediaAdded[] = []
    try {
      for (const [index, file] of files.entries()) {
        const order = files.length > 1 ? `${index + 1}/${files.length} · ` : ''
        const show = (percent: number) => setProgress(percent < 100 ? `Đang thêm ${order}${percent}%` : `Đang thêm ${order}chờ chút…`)
        show(0)
        added.push(await controlService.uploadMedia(await prepare(file), file.name, added.length === 0, show))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Có lỗi, hãy thử lại')
    }
    setProgress(null)
    if (added.length > 0) announceAdded(added)
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*,video/*,.mkv"
        aria-label="Chọn ảnh hoặc video"
        className="hidden"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          if (files.length > 0) void add(files)
        }}
      />
      <Button variant="outline" className={cn(ACTION, className)} disabled={progress !== null} onClick={() => inputRef.current?.click()}>
        {progress === null ? <ImagePlus /> : <LoaderCircle className="animate-spin" />}
        <span className="tabular-nums">{progress ?? 'Ảnh / video'}</span>
      </Button>
    </>
  )
}
