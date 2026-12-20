import { Label } from '@/components/ui/label'
import { FolderPicker } from '../record/FolderPicker'

/** Cài đặt → Nơi lưu bản ghi hình (Daniel chốt 20/12). Để trống = mỗi lần dừng ghi sẽ hỏi lưu ở đâu. */
export function RecordFolderField({ value, onChange, isMainPc }: { value: string; onChange: (folder: string) => void; isMainPc: boolean }) {
  return (
    <section className="space-y-2 rounded-lg border p-3">
      <Label htmlFor="record-folder" className="text-base font-semibold">
        Nơi lưu bản ghi hình
      </Label>
      <FolderPicker id="record-folder" value={value} onChange={onChange} isMainPc={isMainPc} placeholder="Để trống = hỏi mỗi lần dừng ghi" />
      <p className="text-xs text-muted-foreground">
        Thư mục trên máy chính. Để trống thì trong lúc ghi, bản ghi nằm tạm trên máy chính; bấm DỪNG GHI sẽ hỏi lưu ở đâu.
      </p>
    </section>
  )
}
