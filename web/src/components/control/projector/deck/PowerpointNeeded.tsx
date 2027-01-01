import type { DeckKind } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { KIND_ASK } from '../slideStyleText'

interface Props {
  /** null = đóng. */
  kind: DeckKind | null
  showId: string
  onClose: () => void
  /** Vẫn chiếu bằng ảnh. */
  onPicture: () => void
}

/** Kiểu Nhẹ máy mà bấm chiếu game (Daniel chốt 1/1/2027): khuyên mở bằng PowerPoint; bấm từ điện thoại thì file mở trên máy chính. */
export function PowerpointNeeded({ kind, showId, onClose, onPicture }: Props) {
  const { busy, run } = useRunAction()
  const open = () =>
    run(
      'open',
      async () => {
        await controlService.openDeck(showId)
        onClose()
      },
      'Đang mở PowerPoint trên máy chính. Mở xong thì bấm F5',
    )

  return (
    <Dialog open={kind !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{kind && KIND_ASK[kind].title}</DialogTitle>
          <DialogDescription>{kind && KIND_ASK[kind].text}</DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Bấm [Mở PowerPoint] dưới đây.</li>
          <li>Trên máy chính, PowerPoint mở xong thì bấm phím F5. Hình tự lên live.</li>
        </ol>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={busy !== null}
            onClick={() => {
              onClose()
              onPicture()
            }}
          >
            Chiếu bằng ảnh
          </Button>
          <Button disabled={busy !== null} onClick={() => void open()}>
            Mở PowerPoint
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
