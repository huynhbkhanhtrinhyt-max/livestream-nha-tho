import { useEffect, useRef, useState } from 'react'
import { SILENT_DB, type AudioLevel } from '@shared/protocol'
import { controlService } from '@/services/serviceFactory'

export interface LiveLevel extends AudioLevel {
  /** Đã im lặng liên tục bao lâu (ms); 0 = đang có tiếng. */
  silentMs: number
}

/**
 * Dữ liệu "sống" của Phòng phát: mức tiếng từng nguồn (~8 lần/giây) và ảnh nhỏ từng cảnh (1 lần/giây).
 * Chỉ nối khi `active` (tab đang mở), để không tốn OBS khi không ai xem.
 */
export function useStudioFeed(active: boolean) {
  const [levels, setLevels] = useState<Record<string, LiveLevel>>({})
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const silentSince = useRef<Record<string, number>>({})

  useEffect(() => {
    if (!active) return
    const stop = controlService.watchStudio((message) => {
      if (message.type === 'studio:thumbs') {
        setThumbs(message.thumbs)
        return
      }
      const now = Date.now()
      const next: Record<string, LiveLevel> = {}
      for (const level of message.levels) {
        if (level.levelDb >= SILENT_DB) delete silentSince.current[level.name]
        else silentSince.current[level.name] ??= now
        const since = silentSince.current[level.name]
        next[level.name] = { ...level, silentMs: since === undefined ? 0 : now - since }
      }
      setLevels(next)
    })
    return () => {
      stop()
      silentSince.current = {}
    }
  }, [active])

  return { levels, thumbs }
}
