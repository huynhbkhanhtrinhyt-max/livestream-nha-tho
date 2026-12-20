import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import type { RecordState } from '@shared/protocol'
import { recordService } from '@/services/serviceFactory'
import { SaveRecordingDialog } from './SaveRecordingDialog'

/** Bản ghi bị xoá trong chừng này trước khi mở trang thì vẫn báo (người vừa đóng trang mở lại). */
const DISCARD_NOTICE_MS = 10 * 60_000

/**
 * Phần ghi hình dùng chung cho máy tính + điện thoại: hộp "Lưu bản ghi ở đâu?", báo "Đã lưu" / "Bản ghi đã bị xoá",
 * và hộp "Rời trang web?" có sẵn của trình duyệt khi đóng trang lúc đang ghi.
 */
export function RecordLayer({ record, isMainPc }: { record: RecordState; isMainPc: boolean }) {
  const savedAt = useRef(record.lastSaved?.at ?? null)
  const discardedAt = useRef<number | null>(null)

  useEffect(() => {
    const saved = record.lastSaved
    if (!saved || saved.at === savedAt.current) return
    savedAt.current = saved.at
    toast.success(`Đã lưu bản ghi: ${saved.fileName}`, {
      description: saved.folder,
      duration: 10_000,
      action: isMainPc ? { label: 'Mở thư mục', onClick: () => void recordService.openFolder() } : undefined,
    })
  }, [record.lastSaved, isMainPc])

  useEffect(() => {
    if (record.discardedAt === null || record.discardedAt === discardedAt.current) return
    discardedAt.current = record.discardedAt
    if (Date.now() - record.discardedAt > DISCARD_NOTICE_MS) return
    toast.error('Bản ghi hình đã bị xoá vì trang điều khiển bị đóng khi đang ghi.', { duration: 15_000 })
  }, [record.discardedAt])

  useEffect(() => {
    if (!record.recording) return
    // Trình duyệt không cho tự viết chữ: chỉ hiện hộp "Rời trang web?" có sẵn.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [record.recording])

  return <SaveRecordingDialog pending={record.pending} isMainPc={isMainPc} />
}
