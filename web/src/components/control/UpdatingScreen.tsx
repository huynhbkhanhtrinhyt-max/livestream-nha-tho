import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { STORAGE_KEYS } from '@/config'
import { updateService } from '@/services/serviceFactory'

const POLL_MS = 2000
/** Quá 15 phút chưa xong: nhắc xem cửa sổ cập nhật trên máy chính. */
const SLOW_MS = 15 * 60_000

/**
 * Phủ cả trang trong lúc cập nhật: hỏi server 2 giây/lần. Server tắt rồi bật lại (hoặc báo bản khác) là xong:
 * ghi bản mới vào sessionStorage rồi tải lại trang (ControlDashboard báo "Đã cập nhật").
 */
export function UpdatingScreen({ oldVersion }: { oldVersion: string }) {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const startedAt = Date.now()
    let sawDown = false
    let stopped = false
    const poll = async () => {
      const version = await updateService.serverVersion()
      if (stopped) return
      if (version === null) sawDown = true
      else if (sawDown || version !== oldVersion) {
        stopped = true
        sessionStorage.setItem(STORAGE_KEYS.updated, version)
        window.location.reload()
        return
      }
      setSlow(Date.now() - startedAt > SLOW_MS)
    }
    const timer = setInterval(() => void poll(), POLL_MS)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [oldVersion])

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background p-6 text-center">
      <Loader2 className="size-10 animate-spin text-muted-foreground" />
      <p className="text-2xl font-bold">Đang cập nhật phần mềm…</p>
      <p className="max-w-md text-muted-foreground">
        Mất khoảng 2–5 phút. Đừng tắt máy chính. Phần mềm tự mở lại khi xong.
      </p>
      {slow && (
        <p className="max-w-md font-medium text-amber-600 dark:text-amber-400">
          Cập nhật lâu hơn bình thường. Xem cửa sổ "Cập nhật Live Nhà Thờ" trên máy chính: có chữ đỏ thì chụp màn hình gửi
          anh Daniel.
        </p>
      )}
    </div>
  )
}
