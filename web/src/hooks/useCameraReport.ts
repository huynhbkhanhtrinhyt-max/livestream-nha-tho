import { useEffect } from 'react'
import type { CameraReport } from '@shared/protocol'

/** Không đổi gì vẫn báo lại chừng này 1 lần (tin trước có thể rớt giữa đường khi wifi yếu). */
const REPEAT_MS = 10_000

/** Báo máy chính điện thoại đang gửi mức nào + quay được những mức nào (hiện trên nút nguồn). Lỗi thì lần sau báo lại. */
export function useCameraReport(token: string, report: CameraReport, enabled: boolean): void {
  const body = JSON.stringify(report)
  useEffect(() => {
    if (!enabled) return
    const send = async () => {
      try {
        await fetch(`/api/camera/${encodeURIComponent(token)}/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        })
      } catch {
        // Mất mạng: lần sau báo lại
      }
    }
    void send()
    const timer = setInterval(() => void send(), REPEAT_MS)
    return () => clearInterval(timer)
  }, [token, body, enabled])
}
