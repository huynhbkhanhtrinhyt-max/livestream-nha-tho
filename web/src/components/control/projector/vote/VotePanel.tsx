import { useState } from 'react'
import { Download, Flag, LoaderCircle, Play, Redo2, Square, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Candidate, VoteAction, VoteState } from '@shared/protocol'
import { voteBoard } from '@shared/voteRules'
import { Button } from '@/components/ui/button'
import { useCtrlKey } from '@/hooks/useCtrlKey'
import { useRunAction } from '@/hooks/useRunAction'
import { toastError } from '@/lib/toastError'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from '../../ConfirmAction'
import { ACTION } from '../../sources/compact'
import { AddNamesMenu } from './AddNamesMenu'
import { ElectionPicker } from './ElectionPicker'
import { VoteCards } from './VoteCards'
import { VoteNumbers } from './VoteNumbers'

/**
 * Bầu cử: mục thứ 3 của bảng slide (Daniel chốt 2/1/2027). Bấm vào tên là +1, [−] trừ, [✕] xoá tên, Ctrl + Z lùi nhiều bước, Ctrl + Y làm lại, Ctrl + N điền
 * tên người mới. [Chiếu] đưa bảng xếp hạng lên máy
 * chiếu + live. Các phần tử xếp tiếp trong hàng của `SlideDeckPanel`.
 */
export function VotePanel({ votes }: { votes: VoteState }) {
  const { current, showing, canUndo, canRedo } = votes
  const { busy, run } = useRunAction()
  const [last, setLast] = useState('')
  /** Cuộc bầu đang mở thẻ điền tên; đổi sang cuộc khác thì thẻ tự mất. */
  const [addingTo, setAddingTo] = useState<string | null>(null)

  /** Không khoá nút trong lúc chờ: người đọc phiếu bấm rất nhanh. */
  const act = async (action: VoteAction, note = ''): Promise<boolean> => {
    try {
      await controlService.voteAction(action)
      setLast(note)
      return true
    } catch (error) {
      toastError(error)
      return false
    }
  }
  const undo = () => void act({ do: 'undo' }, 'Đã hoàn tác 1 bước')
  const redo = () => void act({ do: 'redo' }, 'Đã làm lại 1 bước')
  const addOne = () => setAddingTo(current?.id ?? null)
  const add = (names: string[]) => act({ do: 'add', names }, names.length > 1 ? `Vừa thêm ${names.length} người` : `Vừa thêm ${names[0]}`)
  useCtrlKey('KeyZ', canUndo, undo)
  useCtrlKey('KeyY', canRedo, redo)
  useCtrlKey('KeyN', current !== null && !current.finished, addOne, true)

  if (!current) {
    return (
      <>
        <ElectionPicker votes={votes} onAct={act} />
        <p className="w-full text-sm text-muted-foreground">Gõ tên cuộc bầu rồi bấm Tạo, sau đó thêm tên người được đề cử.</p>
      </>
    )
  }

  const { finished, candidates, ballots } = current
  const adding = addingTo === current.id && !finished
  const nameOf = (id: string) => candidates.find((person) => person.id === id)?.name ?? ''
  const remove = async (person: Candidate) => {
    if (await act({ do: 'remove', id: person.id }, `Vừa xoá tên ${person.name}`)) toast.success(`Đã xoá ${person.name}`, { description: 'Lỡ tay thì bấm Hoàn tác, số phiếu vẫn còn.' })
  }
  const over = ballots !== null && candidates.some(({ votes: count }) => count > ballots)

  return (
    <>
      <ElectionPicker votes={votes} onAct={act} />
      <Button className={cn(ACTION, showing && 'bg-red-600 text-white hover:bg-red-700')} disabled={busy !== null || (!showing && candidates.length === 0)} onClick={() => void run('show', () => controlService.showVotes(!showing))}>
        {busy === 'show' ? <LoaderCircle className="animate-spin" /> : showing ? <Square className="fill-white" /> : <Play />} {showing ? 'Dừng chiếu' : 'Chiếu bảng này'}
      </Button>
      <div className="flex w-full flex-wrap items-center gap-2">
        <AddNamesMenu disabled={finished} taken={candidates.map(({ name }) => name)} onAddOne={addOne} onAdd={add} />
        <Button variant="outline" className={ACTION} disabled={!canUndo} title="Ctrl + Z" onClick={undo}>
          <Undo2 /> Hoàn tác <span className="text-xs font-normal text-muted-foreground max-md:hidden">Ctrl + Z</span>
        </Button>
        <Button variant="outline" className={ACTION} disabled={!canRedo} title="Ctrl + Y" onClick={redo}>
          <Redo2 /> Làm lại <span className="text-xs font-normal text-muted-foreground max-md:hidden">Ctrl + Y</span>
        </Button>
        {finished ? (
          <Button variant="outline" className={ACTION} onClick={() => void act({ do: 'finish', on: false })}>
            <Flag /> Kiểm phiếu tiếp
          </Button>
        ) : (
          <ConfirmAction title="Kết thúc kiểm phiếu?" description={current.seats ? `${current.seats} người nhiều phiếu nhất được tô sáng trên máy chiếu và live. Cần sửa thì bấm Kiểm phiếu tiếp.` : 'Chưa nhập số người cần bầu nên sẽ không tô sáng ai. Muốn tô sáng thì điền ô Cần bầu trước.'} confirmLabel="Kết thúc" onConfirm={() => void act({ do: 'finish', on: true })}>
            <Button variant="outline" className={ACTION} disabled={candidates.length === 0}>
              <Flag /> Kết thúc kiểm phiếu
            </Button>
          </ConfirmAction>
        )}
        <Button variant="outline" className={ACTION} disabled={busy !== null || candidates.length === 0} onClick={() => void run('file', () => controlService.downloadVotes(current.id, current.title), 'Đã tải file Excel, xem trong thư mục Tải xuống')}>
          <Download /> Xuất Excel
        </Button>
      </div>
      <VoteNumbers election={current} onAct={act} />
      {over && <p className="w-full text-sm font-medium text-amber-700 dark:text-amber-400">Có người nhiều phiếu hơn số lá phiếu. Xem lại số lá phiếu hoặc số phiếu đã bấm.</p>}
      {candidates.length === 0 && !adding ? (
        <p className="w-full text-sm text-muted-foreground">Chưa có tên nào. Bấm Thêm tên hoặc Ctrl + N.</p>
      ) : (
        <VoteCards people={candidates} rows={voteBoard(current).rows} locked={finished} onVote={(id, by) => void act({ do: 'vote', id, by }, `Vừa bấm: ${nameOf(id)} ${by > 0 ? '+1' : '−1'}`)} onRemove={(person) => void remove(person)} onRename={(person, name) => act({ do: 'rename', id: person.id, name }, `Đã sửa tên thành ${name}`)} adding={adding} onAdd={add} onAddClose={() => setAddingTo(null)} />
      )}
      <p className="w-full text-sm text-muted-foreground" role="status">
        {finished ? 'Đã kết thúc. Bấm Kiểm phiếu tiếp nếu cần sửa.' : last || 'Bấm vào tên là cộng 1 phiếu.'}
      </p>
    </>
  )
}
