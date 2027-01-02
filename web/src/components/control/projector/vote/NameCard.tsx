import { useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { parseNames, repeatedNames } from '@shared/voteRules'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { REMOVE } from '../../sources/compact'

interface Props {
  /** Sửa tên: tên đang có. Thêm người mới: bỏ trống. */
  initial?: string
  /** Tên của những người khác, để nhắc trùng. */
  taken: string[]
  onSave: (names: string[]) => Promise<boolean>
  onClose: () => void
}

/**
 * Thẻ điền tên ngay trong bảng bấm (Daniel chốt 2/1/2027, thay hộp nổi): Enter lưu, Esc bỏ. Thêm người mới thì Ctrl + N lưu rồi mở luôn thẻ trống kế tiếp, và dán
 * danh sách nhiều dòng là thêm hết. Trùng tên thì nhắc, Enter lần nữa vẫn lưu được.
 */
export function NameCard({ initial = '', taken, onSave, onClose }: Props) {
  const [text, setText] = useState(initial)
  /** Tên trùng đã nhắc 1 lần. */
  const [warned, setWarned] = useState('')
  const saving = useRef(false)
  const adding = initial === ''
  const name = text.replace(/\s+/g, ' ').trim()
  const repeated = name !== '' && repeatedNames([name], taken).length > 0
  const unchanged = name === '' || name === initial

  const save = async (names: string[], keepOpen: boolean) => {
    if (saving.current) return
    saving.current = true
    const saved = await onSave(names)
    saving.current = false
    if (!saved) return
    setText('')
    setWarned('')
    if (!keepOpen) onClose()
  }
  const submit = (keepOpen = false) => {
    if (unchanged) {
      if (!keepOpen) onClose()
    } else if (repeated && warned !== name) setWarned(name)
    else void save([name], keepOpen)
  }

  return (
    <div className="flex items-stretch overflow-hidden rounded-md border-2 border-dashed border-primary bg-background">
      <div className="min-w-0 flex-1 px-2 py-1.5">
        <Input
          autoFocus
          value={text}
          maxLength={80}
          placeholder="Gõ tên"
          className="h-9 text-base font-semibold desk:h-7 desk:px-2 desk:text-sm"
          aria-label={adding ? 'Tên người mới' : `Sửa tên ${initial}`}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => unchanged && onClose()}
          onPaste={(event) => {
            const names = parseNames(event.clipboardData.getData('text'))
            if (!adding || names.length < 2) return
            event.preventDefault()
            void save(names, false)
          }}
          onKeyDown={(event) => {
            // Bộ gõ tiếng Việt của Windows còn đang ghép chữ thì Enter là của nó.
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Enter') submit()
            else if (event.key === 'Escape') onClose()
            else if (adding && event.code === 'KeyN' && event.ctrlKey && !event.repeat) {
              event.preventDefault()
              event.stopPropagation()
              submit(true)
            }
          }}
        />
        <p className={cn('px-1 pt-1 text-xs', repeated ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted-foreground')} role="status">
          {repeated ? (warned === name ? 'Đã có tên này. Enter lần nữa để vẫn lưu' : 'Đã có tên này') : 'Enter: lưu · Esc: bỏ'}
        </p>
      </div>
      <div className="flex flex-col justify-center border-l">
        <Button variant="ghost" size="icon" className="size-10 rounded-none desk:h-8 desk:w-9" disabled={name === ''} aria-label="Lưu tên" title="Lưu (Enter)" onClick={() => submit()}>
          <Check />
        </Button>
        <Button variant="ghost" size="icon" className={cn('size-10 rounded-none desk:h-8 desk:w-9', REMOVE)} aria-label="Bỏ, không lưu" title="Bỏ (Esc)" onClick={onClose}>
          <X />
        </Button>
      </div>
    </div>
  )
}
