import { useRef } from 'react'
import { ImagePlus, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { resizeForStandby } from '@/lib/resizeImage'
import { controlService } from '@/services/serviceFactory'

/**
 * Đổi ảnh nền màn chờ (Daniel yêu cầu 22/12): chọn ảnh trên máy → thu nhỏ ngay trên trình duyệt → gửi lên máy chính →
 * TV đang ở màn chờ đổi nền ngay. "Dùng nền mặc định" bỏ ảnh, quay về nền theo mùa.
 */
export function StandbyImagePicker({ hasImage }: { hasImage: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { busy, run } = useRunAction()

  const upload = (file: File) =>
    void run(
      'upload',
      async () => {
        const image = await resizeForStandby(file)
        await controlService.uploadStandbyImage(image)
      },
      'Đã đổi ảnh nền, TV đang ở màn chờ thấy ngay',
    )

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) upload(file)
          }}
        />
        <Button variant="outline" className="h-10" disabled={busy !== null} onClick={() => inputRef.current?.click()}>
          <ImagePlus /> {busy === 'upload' ? 'Đang gửi ảnh…' : 'Đổi ảnh nền'}
        </Button>
        {hasImage && (
          <Button
            variant="ghost"
            className="h-10"
            disabled={busy !== null}
            onClick={() => void run('remove', () => controlService.removeStandbyImage(), 'Màn chờ đã về nền mặc định')}
          >
            <RotateCcw /> Dùng nền mặc định
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Nên chọn ảnh ngang, không quá sáng: chữ trắng nằm giữa ảnh.</p>
    </div>
  )
}
