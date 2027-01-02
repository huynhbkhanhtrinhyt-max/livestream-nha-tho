import { useState } from 'react'
import { ChevronDown, Plus, UserPlus, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ACTION } from '../../sources/compact'
import { AddNamesDialog } from './AddNamesDialog'

const OPTION = 'flex min-h-11 w-full items-center gap-2 rounded-sm px-2 text-left text-sm font-medium hover:bg-accent focus-visible:bg-accent focus-visible:outline-none'

interface Props {
  disabled: boolean
  taken: string[]
  /** Mở thẻ điền tên trong bảng bấm. */
  onAddOne: () => void
  onAdd: (names: string[]) => Promise<boolean>
}

/** [Thêm tên] mở bảng nhỏ 2 lựa chọn (Daniel chốt 2/1/2027): từng người = thẻ điền tên trong bảng bấm, nhiều người = hộp dán danh sách. */
export function AddNamesMenu({ disabled, taken, onAddOne, onAdd }: Props) {
  const [menu, setMenu] = useState(false)
  const [many, setMany] = useState(false)
  /** Đã chọn 1 việc thì con trỏ nằm ở ô nhập của việc đó, đừng để bảng nhỏ kéo về nút Thêm tên lúc đóng. */
  const choose = (action: () => void) => {
    setMenu(false)
    action()
  }

  return (
    <>
      <Popover open={menu} onOpenChange={setMenu}>
        <PopoverTrigger asChild>
          <Button variant="outline" className={ACTION} disabled={disabled}>
            <Plus /> Thêm tên <ChevronDown className="opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-64 p-1"
          onCloseAutoFocus={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.code !== 'KeyN' || !event.ctrlKey) return
            event.stopPropagation()
            choose(onAddOne)
          }}
        >
          <button type="button" className={OPTION} onClick={() => choose(onAddOne)}>
            <UserPlus className="size-4 shrink-0" /> <span className="flex-1">Thêm từng người</span>
            <span className="text-xs font-normal text-muted-foreground max-md:hidden">Ctrl + N</span>
          </button>
          <button type="button" className={OPTION} onClick={() => choose(() => setMany(true))}>
            <Users className="size-4 shrink-0" /> Thêm nhiều người một lần
          </button>
        </PopoverContent>
      </Popover>
      <AddNamesDialog open={many} onOpenChange={setMany} taken={taken} onAdd={onAdd} />
    </>
  )
}
