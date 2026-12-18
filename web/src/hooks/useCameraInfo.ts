import { useEffect, useState } from 'react'

export interface CameraInfo {
  id: string
  name: string
  onAir: boolean
  publishing: boolean
}

/** Hỏi máy chủ mỗi giây: tên điện thoại + có đang lên sóng không. `error` là câu của máy chủ khi link sai. */
export function useCameraInfo(token: string) {
  const [info, setInfo] = useState<CameraInfo | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const poll = async () => {
      try {
        const res = await fetch(`/api/camera/${encodeURIComponent(token)}`)
        const body = (await res.json()) as Partial<CameraInfo> & { error?: string }
        if (cancelled) return
        if (res.ok) {
          setInfo(body as CameraInfo)
          setError(null)
        } else {
          setError(body.error ?? 'Link camera không đúng. Xin link mới trên máy chính.')
        }
      } catch {
        if (!cancelled) setError('Mất kết nối với máy chính. Kiểm tra wifi, app sẽ tự thử lại.')
      }
    }
    void poll()
    const timer = setInterval(() => void poll(), 1000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [token])

  return { info, error }
}
