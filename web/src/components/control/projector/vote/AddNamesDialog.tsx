import { useState } from 'react'
import { parseNames, repeatedNames } from '@shared/voteRules'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Tên đã có, để nhắc trùng. */
  taken: string[]
  onAdd: (names: string[]) => Promise<boolean>
}

/** Thêm nhiều người một lần: mỗi dòng 1 người, dán thẳng danh sách từ Word / Zalo được. */
export function AddNamesDialog({ open, onOpenChange, taken, onAdd }: Props) {
  const [text, setText] = useState('')
  const names = parseNames(text)
  const repeated = repeatedNames(names, taken)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Thêm nhiều người vào danh sách bầu</DialogTitle>
          <DialogDescription>Mỗi dòng 1 người. Dán cả danh sách vào cũng được, số thứ tự ở đầu dòng tự bỏ.</DialogDescription>
        </DialogHeader>
        <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder={'Nguyễn Văn A\nTrần Thị B'} className="h-56 resize-none text-base" aria-label="Danh sách tên" autoFocus />
        {repeated.length > 0 && (
          <p className="text-sm font-medium wrap-anywhere text-amber-700 dark:text-amber-400" role="status">
            Trùng tên: {repeated.slice(0, 5).join(', ')}
            {repeated.length > 5 && ` và ${repeated.length - 5} tên nữa`}. Nếu là 2 người khác nhau thì cứ bấm Thêm.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" className="h-10" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button
            className="h-10"
            disabled={names.length === 0}
            onClick={async () => {
              if (!(await onAdd(names))) return
              setText('')
              onOpenChange(false)
            }}
          >
            {names.length > 0 ? `Thêm ${names.length} người` : 'Thêm'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
