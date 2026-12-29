import { useState } from 'react'
import { Clapperboard, Image, Plus, Trash2 } from 'lucide-react'
import type { MediaStage, MediaView, ObsSources } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from '../ConfirmAction'
import { ACTION, HEADING } from '../sources/compact'
import { announceAdded } from './announceAdded'
import { clock, fileSize, unusedMedia } from './mediaText'

const SHOWN = 3

/**
 * Ảnh / video đã thêm mà chưa nằm trong cảnh đang phát (Daniel chốt 26/12: giữ lại cho buổi sau): bấm [Thêm lại] là có ngay, không phải tìm lại
 * file, và chiếu luôn. [Xoá] thì lần sau không gợi ý file đó nữa. Không có gì thì không hiện.
 */
export function UsedMedia({ media, sources, stage }: { media: MediaView[]; sources: ObsSources; stage: MediaStage }) {
  const { busy, run } = useRunAction()
  const [all, setAll] = useState(false)
  const items = unusedMedia(media, sources.items, stage.prepared)
  if (items.length === 0) return null

  return (
    <section className="space-y-1.5">
      <h4 className={HEADING}>
        Đã dùng<span className="font-normal text-muted-foreground"> · bấm Xoá thì lần sau không gợi ý nữa</span>
      </h4>
      <ul className="space-y-1.5">
        {(all ? items : items.slice(0, SHOWN)).map((item) => {
          const Icon = item.kind === 'image' ? Image : Clapperboard
          return (
            <li key={item.id} className="flex items-center gap-1.5 rounded-md border bg-background py-1.5 pr-1.5 pl-3 desk:py-1 desk:pl-2.5">
              <Icon className="size-4 shrink-0 desk:size-3.5" />
              <span className="min-w-0 flex-1 text-sm font-medium desk:text-[13px] desk:leading-snug">
                <span className="line-clamp-2 wrap-anywhere desk:line-clamp-1" title={item.name}>
                  {item.name}
                </span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {item.seconds !== null && `${clock(item.seconds)} · `}
                  {fileSize(item.bytes)}
                </span>
              </span>
              <Button variant="outline" className={ACTION} disabled={busy !== null} onClick={() => void run('add', async () => announceAdded([await controlService.addMedia(item.id)]))}>
                <Plus /> Thêm lại
              </Button>
              <ConfirmAction
                title={`Xoá "${item.name}"?`}
                description="Lần sau mục Đã dùng không hiện file này nữa. Chỉ xoá bản đã chép vào phần mềm live, file gốc trên máy của bạn vẫn còn."
                confirmLabel="Xoá"
                destructive
                onConfirm={() => void run('remove', () => controlService.removeMedia(item.id), 'Đã xoá khỏi mục Đã dùng')}
              >
                <Button variant="outline" className={`${ACTION} text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300`} disabled={busy !== null} aria-label={`Xoá ${item.name} khỏi mục Đã dùng`}>
                  <Trash2 /> Xoá
                </Button>
              </ConfirmAction>
            </li>
          )
        })}
      </ul>
      {!all && items.length > SHOWN && (
        <Button variant="ghost" className={ACTION} onClick={() => setAll(true)}>
          Xem thêm {items.length - SHOWN}
        </Button>
      )}
    </section>
  )
}
