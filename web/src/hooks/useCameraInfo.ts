import { useEffect, useState } from 'react'
import type { CameraQuality } from '@shared/protocol'
import { linkStateOf, nextPollMs, type LinkState } from '@/lib/cameraRecovery'

export interface CameraInfo {
  id: string
  name: string
  onAir: boolean
  publishing: boolean
  /** Mức nét tối đa người vận hành cho phép; null = không giới hạn. */
  maxQuality: CameraQuality | null
}

/** Máy chính không trả lời quá chừng này thì bỏ lần hỏi đó, hỏi lại (wifi rớt giữa chừng). */
const FETCH_TIMEOUT_MS = 5000

/**
 * Hỏi máy chủ mỗi giây: tên điện thoại + có đang lên sóng không. `error` là câu của máy chủ khi link sai.
 * Link đã bị xoá (`link === 'gone'`) thì thôi hỏi; bị tạm chặn thì hỏi 30 giây/lần (xem cameraRecovery).
 */
export function useCameraInfo(token: string) {
  const [info, setInfo] = useState<CameraInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [link, setLink] = useState<LinkState>('ok')

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let abort: AbortController | null = null
    const poll = async () => {
      abort = new AbortController()
      const giveUp = setTimeout(() => abort?.abort(), FETCH_TIMEOUT_MS)
      let state: LinkState = 'offline'
      try {
        const res = await fetch(`/api/camera/${encodeURIComponent(token)}`, { signal: abort.signal })
        const body = (await res.json()) as Partial<CameraInfo> & { error?: string }
        state = linkStateOf(res.status)
        if (cancelled) return
        if (res.ok) {
          setInfo(body as CameraInfo)
          setError(null)
        } else {
          setError(body.error ?? 'Link camera không đúng. Xin link mới trên máy chính.')
        }
      } catch {
        if (cancelled) return
        setError('Mất kết nối với máy chính. Kiểm tra wifi, app sẽ tự thử lại.')
      } finally {
        clearTimeout(giveUp)
      }
      setLink(state)
      const delay = nextPollMs(state)
      if (delay !== null) timer = setTimeout(() => void poll(), delay)
    }
    void poll()
    return () => {
      cancelled = true
      clearTimeout(timer)
      abort?.abort()
    }
  }, [token])

  return { info, error, link }
}
