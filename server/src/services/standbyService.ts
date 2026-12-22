// Màn chờ trên TV: ghép kiểu chữ (settingsService), ảnh nền, logo và video nền thành 1 trạng thái cho trang điều khiển và TV.
// Nền là ảnh HOẶC video: tải ảnh lên thì bỏ video, video xong thì ảnh nền = ảnh chụp từ video đó.
import { countdownTarget, type StandbyLook, type StandbyMedia, type StandbyState, type StandbyView } from '../../../shared/protocol'
import { createStandbyImageService } from './standbyImageService'
import { createStandbyVideoService } from './standbyVideoService'

interface StandbyDeps {
  dir: string
  getLook: () => StandbyLook
  isStreaming: () => boolean
  now?: () => number
}

export function createStandbyService({ dir, getLook, isStreaming, now = Date.now }: StandbyDeps) {
  const listeners = new Set<(change: 'view' | 'job') => void>()
  const notify = (change: 'view' | 'job') => listeners.forEach((listener) => listener(change))
  const background = createStandbyImageService({ dir, now })
  const logo = createStandbyImageService({ dir, kind: 'logo', now })
  const video = createStandbyVideoService({ dir, isStreaming, now, savePoster: (jpeg) => void background.save(jpeg), onChange: () => notify('job') })
  background.onChange(() => notify('view'))
  logo.onChange(() => notify('view'))

  const media = (): StandbyMedia => ({ image: background.url(), video: video.url(), logo: logo.url() })

  return {
    video,
    logo,
    /** Ảnh nền: đổi/bỏ ảnh là bỏ luôn video đang dùng hoặc đang chuyển. */
    background: {
      read: background.read,
      save(data: Buffer): string {
        const url = background.save(data)
        if (video.url() || video.job().state !== 'idle') {
          video.clear()
          notify('view')
        }
        return url
      },
      remove(): void {
        video.clear()
        background.remove()
        notify('view')
      },
    },
    getState: (): StandbyState => ({ look: getLook(), ...media(), job: video.job() }),
    getView(): StandbyView {
      const look = getLook()
      const serverNow = now()
      return { look, ...media(), countdownTo: look.clock === 'countdown' ? countdownTarget(look.countdownTime, serverNow) : null, serverNow }
    },
    /** `view`: TV phải đổi theo; `job`: chỉ tiến độ chuyển video (trang điều khiển). */
    onChange(listener: (change: 'view' | 'job') => void): void {
      listeners.add(listener)
    },
  }
}

export type StandbyService = ReturnType<typeof createStandbyService>
