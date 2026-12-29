import { toast } from 'sonner'
import type { MediaAdded } from '@shared/protocol'
import { toastError } from '@/lib/toastError'
import { controlService } from '@/services/serviceFactory'
import { addedMessage, shortName } from './mediaText'

/** Đủ lâu để thấy nút [Chiếu ngay] trong lúc đang bận phát. */
const ASK_MS = 15_000

async function showNow({ id, name }: MediaAdded['item']): Promise<void> {
  try {
    await controlService.showMedia(id)
    toast.success(`Đang chiếu "${shortName(name)}"`)
  } catch (error) {
    toastError(error)
  }
}

/** Báo sau khi thêm ảnh / video (Daniel chốt 26/12): chưa phát thì đã chiếu luôn; đang phát thì để ẩn, có nút [Chiếu ngay] cho khỏi lỡ cắt hình. */
export function announceAdded(added: MediaAdded[]): void {
  const text = addedMessage(added)
  if (added.some(({ prepared }) => prepared)) toast.success(text)
  else if (added.some(({ scene }) => scene === null)) toast.warning(text)
  else if (added.some(({ shown }) => shown)) toast.success(text)
  else toast.success(text, { duration: ASK_MS, action: { label: 'Chiếu ngay', onClick: () => void showNow(added[0].item) } })
}
