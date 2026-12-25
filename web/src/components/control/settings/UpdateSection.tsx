import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import type { UpdateInfo } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { ConfirmAction } from '@/components/control/ConfirmAction'
import { updateService } from '@/services/serviceFactory'

interface Props {
  isMainPc: boolean
  streaming: boolean
  /** Server đã nhận lệnh: trang chuyển sang màn "Đang cập nhật…" (truyền bản cũ để biết khi nào xong). */
  onStarted: (oldVersion: string) => void
}

/** Mục "Cập nhật phần mềm" trong hộp Cài đặt (Daniel chốt 19/12): mở hộp là tự hỏi GitHub có bản mới. */
export function UpdateSection({ isMainPc, streaming, onStarted }: Props) {
  const [info, setInfo] = useState<UpdateInfo | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const loaded = await updateService.check()
        if (!cancelled) setInfo(loaded)
      } catch (error) {
        if (!cancelled) {
          setInfo({ currentVersion: 'không rõ', newChanges: null, message: error instanceof Error ? error.message : 'Không kiểm được bản mới' })
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const start = async () => {
    if (!info) return
    setBusy(true)
    try {
      await updateService.start()
      onStarted(info.currentVersion)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không cập nhật được, thử lại')
    } finally {
      setBusy(false)
    }
  }

  const hasUpdate = (info?.newChanges ?? 0) > 0
  const blocker = !isMainPc
    ? 'Chỉ máy chính (máy chạy OBS) mới cập nhật được.'
    : streaming
      ? 'Đang phát sóng thì không cập nhật được. Bấm DỪNG PHÁT trước.'
      : null

  return (
    <section className="space-y-2 rounded-lg border p-3">
      <p className="text-base font-semibold">Cập nhật phần mềm</p>
      {!info ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Đang kiểm tra bản mới…
        </p>
      ) : (
        <>
          <p className="text-sm">Bản đang dùng: {info.currentVersion}</p>
          {info.message ? (
            <p className="text-sm text-amber-600 dark:text-amber-400">{info.message}</p>
          ) : hasUpdate ? (
            <p className="flex items-center gap-2 text-sm font-medium text-red-600 dark:text-red-400">
              <span className="size-2 rounded-full bg-red-600" /> Có bản mới ({info.newChanges} thay đổi)
            </p>
          ) : (
            <p className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
              <CheckCircle2 className="size-4" /> Đang dùng bản mới nhất
            </p>
          )}
          {hasUpdate && (
            <>
              <ConfirmAction
                title="Cập nhật ngay?"
                description="Hệ thống live và OBS sẽ tắt khoảng 2–5 phút rồi tự bật lại. TV các tầng sẽ về màn hình chờ trong lúc đó."
                confirmLabel="Cập nhật ngay"
                onConfirm={() => void start()}
              >
                <Button type="button" variant="destructive" className="h-10 w-full" disabled={busy || blocker !== null}>
                  {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} CẬP NHẬT HỆ THỐNG LIVE
                </Button>
              </ConfirmAction>
              <p className="text-xs text-muted-foreground">{blocker ?? 'Mất 2–5 phút, cần internet. Phần mềm tự mở lại khi xong.'}</p>
            </>
          )}
        </>
      )}
    </section>
  )
}
