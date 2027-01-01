import { useState } from 'react'
import { Folder, FolderOpen, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'
import type { FolderKind, ProjectorApp, SlideFolder } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { toastError } from '@/lib/toastError'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from '../../ConfirmAction'

const KINDS: Record<ProjectorApp, FolderKind[]> = { powerpoint: ['powerpoint'], freeshow: ['shows', 'backgrounds', 'audio'] }
const NAME: Record<FolderKind, string> = { powerpoint: 'File PowerPoint', shows: 'Bài hát', backgrounds: 'Ảnh / video nền', audio: 'Âm thanh' }
const UNIT: Record<FolderKind, string> = { powerpoint: 'bài', shows: 'bài', backgrounds: 'file', audio: 'file' }

interface RowProps {
  folder: SlideFolder
  isMainPc: boolean
  busy: FolderKind | null
  onPick: () => void
}

function FolderRow({ folder, isMainPc, busy, onPick }: RowProps) {
  const { kind, labels, count, missing } = folder
  const change = (
    <Button variant="outline" size="sm" disabled={busy !== null} onClick={kind === 'shows' ? undefined : onPick}>
      {busy === kind && <LoaderCircle className="animate-spin" />} Đổi
    </Button>
  )
  const open = async () => {
    try {
      await controlService.openFolder(kind)
    } catch (error) {
      toastError(error)
    }
  }

  return (
    <div className="flex items-start gap-2 border-t pt-2 first:border-t-0 first:pt-0">
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">
          {NAME[kind]} <span className="font-normal text-muted-foreground tabular-nums">· {missing ? 'không thấy thư mục' : `${count} ${UNIT[kind]}`}</span>
        </p>
        {labels.map((label) => (
          <p key={label} className="text-xs wrap-anywhere text-muted-foreground">
            {label}
          </p>
        ))}
        {labels.length === 0 && <p className="text-xs text-muted-foreground">Mở FreeShow lên 1 lần để có thư mục này.</p>}
      </div>
      {isMainPc && labels.length > 0 && (
        <div className="flex shrink-0 gap-1">
          {kind === 'shows' ? (
            <ConfirmAction
              title="Đổi chỗ để bài hát của FreeShow?"
              description="FreeShow để bài hát chung với mẫu và chương trình của nó. Chọn thư mục xong, phần mềm đóng FreeShow, chép tất cả sang thư mục mới rồi mở lại, khoảng 10 giây. Bản cũ vẫn giữ nguyên. Đừng làm lúc đang chiếu bằng FreeShow."
              confirmLabel="Chọn thư mục"
              onConfirm={onPick}
            >
              {change}
            </ConfirmAction>
          ) : (
            change
          )}
          <Button variant="outline" size="icon-sm" aria-label={`Mở thư mục ${NAME[kind]}`} title="Mở thư mục để chép file vào" onClick={() => void open()}>
            <FolderOpen />
          </Button>
        </div>
      )}
    </div>
  )
}

/**
 * Nút thư mục cuối hàng của bảng slide (Daniel chốt 29/12): xem đang lấy bài ở đâu, đổi, mở ra để chép file. PowerPoint 1 thư mục; FreeShow 3 thư mục. Hộp
 * chọn hiện trên máy chính nên máy khác chỉ xem được.
 */
export function FolderButton({ app, isMainPc }: { app: ProjectorApp; isMainPc: boolean }) {
  const [folders, setFolders] = useState<SlideFolder[] | null>(null)
  const [busy, setBusy] = useState<FolderKind | null>(null)

  const load = async () => {
    try {
      setFolders(await controlService.loadFolders())
    } catch (error) {
      toastError(error)
    }
  }
  const pick = async (kind: FolderKind) => {
    setBusy(kind)
    try {
      const { changed, folders: next } = await controlService.pickFolder(kind)
      setFolders(next)
      if (changed) toast.success(`Đã đổi thư mục ${NAME[kind].toLowerCase()}`)
    } catch (error) {
      toastError(error)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Popover onOpenChange={(open) => void (open && load())}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="size-10 desk:size-8" aria-label="Thư mục" title="Đang lấy bài ở thư mục nào, đổi thư mục">
          <Folder />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} className="w-[min(92vw,24rem)] space-y-2 p-3">
        {folders === null ? (
          <p className="text-sm text-muted-foreground">Đang xem thư mục…</p>
        ) : (
          folders.filter(({ kind }) => KINDS[app].includes(kind)).map((folder) => <FolderRow key={folder.kind} folder={folder} isMainPc={isMainPc} busy={busy} onPick={() => void pick(folder.kind)} />)
        )}
        {!isMainPc && <p className="border-t pt-2 text-xs text-muted-foreground italic">Đổi thư mục thì làm trên máy chính.</p>}
      </PopoverContent>
    </Popover>
  )
}
