// Lời bài hát từ FreeShow đang về chậm vì sao (Daniel chốt 24/12): ghép số đo của máy đang lên hình (freeshowLag) với các
// điện thoại đang gửi hình. 24/12 đo thật: điện thoại gửi 4K (16,7 Mbps) thì máy FreeShow cùng wifi mất 52% gói, ngừng gửi là hết.
import { lighterQuality, qualityOf, type CameraView, type LyricsDelay, type LyricsState } from '../../../shared/protocol'
import type { FreeshowLag } from './freeshow/freeshowLag'
import { FREESHOW_PREFIX } from './projectors/projectorRegistry'

const LOCAL_HOST = '127.0.0.1'

export interface LyricsDelayDeps {
  getLyrics: () => Pick<LyricsState, 'activeId' | 'projectors' | 'source'>
  /** Số đo của 1 máy FreeShow theo IP. */
  lagOf: (host: string) => FreeshowLag
  getCameras: () => CameraView[]
}

/** Điện thoại đang gửi mức cao nhất mà còn giảm được. */
function heaviestCamera(cameras: CameraView[]): LyricsDelay['camera'] {
  const sending = cameras.flatMap((camera) => {
    if (!camera.publishing || !camera.mode) return []
    const quality = qualityOf(camera.mode)
    const reduceTo = lighterQuality(quality)
    return reduceTo ? [{ id: camera.id, name: camera.name, quality, reduceTo }] : []
  })
  return sending.sort((a, b) => Number(b.quality) - Number(a.quality))[0] ?? null
}

export function createLyricsDelay({ getLyrics, lagOf, getCameras }: LyricsDelayDeps) {
  return {
    /** null = lời về bình thường, hoặc không lấy lời từ FreeShow qua mạng. */
    get(): LyricsDelay | null {
      const { activeId, projectors, source } = getLyrics()
      const active = projectors.find((projector) => projector.id === activeId)
      if (source !== 'network' || active?.app !== 'freeshow' || active.settings.mode === 'off') return null
      const host = active.id.slice(FREESHOW_PREFIX.length)
      const state = lagOf(host)
      if (!state) return null
      const base = { state, machine: active.name, camera: null }
      if (host === LOCAL_HOST) return { ...base, cause: 'main-pc' }
      const camera = state === 'lost' ? null : heaviestCamera(getCameras())
      return camera ? { ...base, cause: 'camera', camera } : { ...base, cause: 'wifi' }
    },
  }
}
