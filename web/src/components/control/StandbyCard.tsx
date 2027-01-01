import { useState } from 'react'
import { Loader2, Pencil } from 'lucide-react'
import type { StandbyState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StandbyDialog } from './standby/StandbyDialog'
import { StandbyPreview } from './standby/StandbyPreview'

/**
 * Màn chờ trên TV khi chưa phát. Daniel chốt 22/12: trên thẻ chỉ có khung xem thử + nút [Sửa màn chờ]; mọi thứ sửa trong
 * hộp (`standby/StandbyDialog`).
 */
export function StandbyCard({ standby, streaming }: { standby: StandbyState; streaming: boolean }) {
  const [open, setOpen] = useState(false)
  const { job, video, image } = standby
  return (
    <Card>
      <CardHeader>
        <CardTitle>Màn chờ trên TV</CardTitle>
        <CardAction>
          <Button variant="outline" className="h-10 desk:h-8" onClick={() => setOpen(true)}>
            <Pencil /> Sửa màn chờ
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-2">
        {/* Nền video: thẻ chỉ hiện ảnh của video, khỏi chạy video suốt buổi trên máy chính. */}
        <StandbyPreview content={{ ...standby, video: image ? null : video }} />
        {job.state === 'converting' && (
          <p className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
            <Loader2 className="size-4 animate-spin" /> Đang chuyển video cho TV: {job.percent}%. Xong thì TV tự đổi.
          </p>
        )}
        {job.state === 'error' && <p className="text-sm text-red-600 dark:text-red-400">Chưa đổi được video nền. {job.error}</p>}
      </CardContent>
      <StandbyDialog open={open} onOpenChange={setOpen} standby={standby} streaming={streaming} />
    </Card>
  )
}
