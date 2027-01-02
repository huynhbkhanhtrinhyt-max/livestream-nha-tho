import { useState } from 'react'
import { Plus } from 'lucide-react'
import { parseNames } from '@shared/voteRules'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { ACTION } from '../../sources/compact'

/** Thêm 1 hay nhiều tên: mỗi dòng 1 người, dán thẳng danh sách từ Word / Zalo được. */
export function AddNamesDialog({ disabled, onAdd }: { disabled: boolean; onAdd: (names: string[]) => Promise<boolean> }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const names = parseNames(text)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className={ACTION} disabled={disabled}>
          <Plus /> Thêm tên
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Thêm tên vào danh sách bầu</DialogTitle>
          <DialogDescription>Mỗi dòng 1 người. Dán cả danh sách vào cũng được, số thứ tự ở đầu dòng tự bỏ.</DialogDescription>
        </DialogHeader>
        <Textarea value={text} onChange={(event) => setText(event.target.value)} placeholder={'Nguyễn Văn A\nTrần Thị B'} className="h-56 resize-none text-base" aria-label="Danh sách tên" autoFocus />
        <DialogFooter>
          <Button variant="outline" className="h-10" onClick={() => setOpen(false)}>
            Huỷ
          </Button>
          <Button
            className="h-10"
            disabled={names.length === 0}
            onClick={async () => {
              if (!(await onAdd(names))) return
              setText('')
              setOpen(false)
            }}
          >
            {names.length > 0 ? `Thêm ${names.length} người` : 'Thêm'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
