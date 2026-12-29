import { useEffect, useState } from 'react'
import type { LyricsState } from '@shared/protocol'
import { localDevice } from '@/components/control/projector/localText'
import { playingKey } from '@/components/control/projector/deck/deckText'
import { slidePictures } from '@/components/control/projector/deck/pictures'
import { controlService } from '@/services/serviceFactory'

/** `picture`: ảnh slide PowerPoint (null = đang lấy). `text`: chữ của slide FreeShow (FreeShow không cho lấy ảnh nhanh). */
export type ShownSlide = { kind: 'picture'; src: string | null } | { kind: 'text'; text: string }

/**
 * Slide đang chiếu trên máy chính (kiểu "Máy này"), lấy thẳng từ PowerPoint / FreeShow, không cần OBS (Daniel chốt 29/12). null = không chiếu gì.
 * Ảnh PowerPoint là ảnh đứng yên: hiệu ứng, video trong slide không chạy ở đây.
 */
export function useShownSlide(lyrics: LyricsState): ShownSlide | null {
  const device = lyrics.source === 'local' ? localDevice(lyrics) : null
  const showing = device?.online && (device.slide !== null || device.showing) ? device : null
  const powerpoint = showing?.app === 'powerpoint'
  const index = showing?.slide?.index ?? null
  /** Người chiếu mở file khác thì đổi. */
  const playing = powerpoint ? playingKey(showing) : null
  const [picture, setPicture] = useState<string | null>(null)

  // Mỗi lần đổi slide đều hỏi lại file nào đang chiếu (vài chục mili giây): 2 file cùng số slide thì nhìn số slide không biết được.
  useEffect(() => {
    if (playing === null || index === null) return
    let gone = false
    const load = async () => {
      try {
        const { showId } = await controlService.loadDeck('powerpoint', '', false)
        const taken = showId && !gone ? await slidePictures.get(showId, index) : null
        // Giữ ảnh cũ tới khi có ảnh mới, đổi slide không chớp đen.
        if (!gone && taken) setPicture(taken)
      } catch {
        // PowerPoint đang bận hoặc vừa đóng: giữ ảnh cũ, slide sau lấy lại
      }
    }
    void load()
    return () => {
      gone = true
    }
  }, [playing, index])

  if (!showing) return null
  if (powerpoint) return { kind: 'picture', src: picture }
  return { kind: 'text', text: showing.slide?.text.trim() || 'FreeShow đang chiếu hình nền, không có chữ' }
}
