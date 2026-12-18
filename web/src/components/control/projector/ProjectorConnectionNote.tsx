import type { ProjectorView } from '@shared/protocol'
import { useDelayedFlag } from '@/hooks/useDelayedFlag'
import { ConnectionNote } from '../ConnectionNote'
import { describeProjectorNote, isMissingSlideImage } from './projectorText'

/** Slide đã đổi mà ảnh chưa tới liên tục chừng này thì mới báo (ảnh cần vài giây để gửi về). */
export const NO_IMAGE_AFTER_MS = 4_000

/** Dưới bảng máy: máy đang lên hình mất kết nối (đỏ) hoặc không gửi được ảnh slide (vàng). Ổn thì không hiện gì. */
export function ProjectorConnectionNote({ projector }: { projector: ProjectorView }) {
  const noImage = useDelayedFlag(isMissingSlideImage(projector), NO_IMAGE_AFTER_MS)
  const note = describeProjectorNote(projector, noImage)
  if (!note) return null
  return <ConnectionNote tone={note.tone}>{note.text}</ConnectionNote>
}
