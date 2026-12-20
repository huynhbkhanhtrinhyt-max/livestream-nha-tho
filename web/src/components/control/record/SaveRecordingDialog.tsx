import { useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { WINDOWS_FOLDER_PATTERN, type RecordState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { recordService } from '@/services/serviceFactory'
import { FolderPicker } from './FolderPicker'
import { spokenDuration } from './recordView'

type Pending = NonNullable<RecordState['pending']>

/**
 * Cài đặt để trống "Nơi lưu bản ghi": dừng ghi xong hỏi lưu ở đâu (Daniel chốt 20/12). Không đóng được bằng
 * bấm ra ngoài: phải chọn LƯU Ở ĐÂY hoặc Để trong thư mục tạm (file không bao giờ mất).
 */
export function SaveRecordingDialog({ pending, isMainPc }: { pending: Pending | null; isMainPc: boolean }) {
  return (
    <Dialog open={pending !== null}>
      <DialogContent
        showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        className="sm:max-w-lg"
      >
        {pending && <SaveForm key={pending.fileName} pending={pending} isMainPc={isMainPc} />}
      </DialogContent>
    </Dialog>
  )
}

function SaveForm({ pending, isMainPc }: { pending: Pending; isMainPc: boolean }) {
  const [folder, setFolder] = useState('')
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState<'save' | 'temp' | null>(null)

  const act = async (kind: 'save' | 'temp') => {
    if (kind === 'save' && !WINDOWS_FOLDER_PATTERN.test(folder.trim())) {
      toast.error(isMainPc ? 'Bấm "Chọn thư mục…" hoặc gõ đường dẫn, vd D:\\Video' : 'Gõ đường dẫn thư mục trên máy chính, vd D:\\Video')
      return
    }
    setBusy(kind)
    try {
      if (kind === 'save') await recordService.save(folder.trim(), remember)
      else await recordService.keepTemp()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không lưu được, thử lại')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Lưu bản ghi ở đâu?</DialogTitle>
        <DialogDescription>
          {pending.fileName} · {spokenDuration(pending.durationMs)}
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <Label htmlFor="record-save-folder">Thư mục trên máy chính</Label>
        <FolderPicker id="record-save-folder" value={folder} onChange={setFolder} isMainPc={isMainPc} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-zinc-900" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Dùng thư mục này cho các lần sau (không hỏi nữa)
        </label>
      </div>
      <DialogFooter className="gap-2">
        <Button variant="outline" className="h-10" disabled={busy !== null} onClick={() => void act('temp')}>
          {busy === 'temp' && <Loader2 className="animate-spin" />} Để trong thư mục tạm
        </Button>
        <Button className="h-10" disabled={busy !== null} onClick={() => void act('save')}>
          {busy === 'save' ? <Loader2 className="animate-spin" /> : <Save />} LƯU Ở ĐÂY
        </Button>
      </DialogFooter>
    </>
  )
}
