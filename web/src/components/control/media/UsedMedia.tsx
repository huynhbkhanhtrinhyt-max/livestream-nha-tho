import { useState } from 'react'
import { Clapperboard, Image, Plus, Trash2 } from 'lucide-react'
import type { MediaView, ObsSources } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from '../ConfirmAction'
import { clock, fileSize, unusedMedia } from './mediaText'

const SHOWN = 3

/**
 * Ảnh / video đã thêm mà chưa nằm trong cảnh đang phát (Daniel chốt 26/12: giữ lại cho buổi sau): bấm [Thêm lại] là có ngay, không phải tìm lại
 * file. [Xoá] cho đỡ tốn ổ đĩa. Không có gì thì không hiện.
 */
export function UsedMedia({ media, sources, obsReady }: { media: MediaView[]; sources: ObsSources; obsReady: boolean }) {
  const { busy, run } = useRunAction()
  const [all, setAll] = useState(false)
  const items = unusedMedia(media, sources.items)
  if (items.length === 0) return null

  return (
    <section className="space-y-1.5">
      <h4 className="text-sm font-semibold">Đã dùng</h4>
      <ul className="space-y-1.5">
        {(all ? items : items.slice(0, SHOWN)).map((item) => {
          const Icon = item.kind === 'image' ? Image : Clapperboard
          return (
            <li key={item.id} className="flex items-center gap-1.5 rounded-md border bg-background py-1.5 pr-1.5 pl-3">
              <Icon className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 text-sm font-medium">
                <span className="line-clamp-2 wrap-anywhere" title={item.name}>
                  {item.name}
                </span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {item.seconds !== null && `${clock(item.seconds)} · `}
                  {fileSize(item.bytes)}
                </span>
              </span>
              <Button variant="outline" className="h-10" disabled={!obsReady || busy !== null} onClick={() => void run('add', async () => void (await controlService.addMedia(item.id)), `Đã thêm lại "${item.name}", đang ẩn. Bấm tên để chiếu.`)}>
                <Plus /> Thêm lại
              </Button>
              <ConfirmAction
                title={`Xoá "${item.name}"?`}
                description="Chỉ xoá bản đã chép vào phần mềm live. File gốc trên máy của bạn vẫn còn."
                confirmLabel="Xoá"
                destructive
                onConfirm={() => void run('remove', () => controlService.removeMedia(item.id), 'Đã xoá')}
              >
                <Button variant="ghost" size="icon" className="size-10 text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300" disabled={busy !== null} aria-label={`Xoá ${item.name}`} title="Xoá">
                  <Trash2 />
                </Button>
              </ConfirmAction>
            </li>
          )
        })}
      </ul>
      {!all && items.length > SHOWN && (
        <Button variant="ghost" className="h-10" onClick={() => setAll(true)}>
          Xem thêm {items.length - SHOWN}
        </Button>
      )}
    </section>
  )
}
