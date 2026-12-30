// Cửa sổ nhỏ của camera / video khi slide chiếu Toàn màn hình (Daniel chốt 30/12): 1 công tắc cho nguồn đang chiếu ở thẻ Xem live. Mỗi lần slide toàn màn
// hình đều bắt đầu ở Tắt; slide thôi toàn màn hình (đổi cách hiện, dừng chiếu) thì tự tắt, hình to lại. Đổi bài làm slide hụt một chút thì vẫn giữ.
import type { CameraWindow, CameraWindowPatch, CameraWindowPlace, ObsSources } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import type { ObsCameraWindow } from './obsCameraWindow'
import type { SlideCover } from './projectors/slideCover'

/** Slide mất chừng này thì ẩn cửa sổ nhỏ (lúc đổi bài hụt vài khung hình thì đừng nháy). */
export const HIDE_MS = 300
/** Slide mất chừng này là đã dừng chiếu: lần sau bắt đầu lại ở Tắt. */
export const FORGET_MS = 3_000

export interface CameraWindowDeps {
  layer: ObsCameraWindow
  getCover: () => SlideCover
  getSources: () => ObsSources
  obsReady: () => boolean
  initial: CameraWindowPlace
  save: (place: CameraWindowPlace) => void
  onChange: () => void
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createCameraWindow({ layer, getCover, getSources, obsReady, initial, save, onChange }: CameraWindowDeps) {
  let place = initial
  let on = false
  let covered = false
  let timers: NodeJS.Timeout[] = []
  let queue: Promise<unknown> = Promise.resolve()
  let shown = false
  let told = ''

  const isShowing = () => on && covered && obsReady()
  const getState = (): CameraWindow => ({ ...place, available: obsReady() && (covered || on), on })

  function tell(): void {
    const now = JSON.stringify([getState(), isShowing()])
    if (now === told) return
    told = now
    onChange()
  }

  /** Đưa OBS về đúng trạng thái hiện giờ. Gọi dồn dập thì chạy lần lượt, lần nào cũng đọc trạng thái mới nhất. */
  function apply(): Promise<void> {
    const run = queue.then(async () => {
      if (!obsReady()) return
      const { scene } = getSources()
      if (isShowing() && scene) {
        shown = true
        await layer.show(scene, place)
        await layer.hide(scene)
      } else if (shown) {
        await layer.hide()
        shown = false
      }
    })
    queue = run.catch(() => {})
    return run
  }
  const applyQuietly = () => void apply().catch((error: unknown) => log.warn(`Cửa sổ nhỏ của camera trong OBS lỗi: ${message(error)}`))

  function set(next: { on?: boolean; covered?: boolean }): void {
    const before = isShowing()
    on = next.on ?? on
    covered = next.covered ?? covered
    if (isShowing() !== before) applyQuietly()
    tell()
  }

  function clearTimers(): void {
    timers.forEach(clearTimeout)
    timers = []
  }

  return {
    getState,
    /** Đang hiện trên hình live: máy chiếu làm gương theo (localPicture.planStage). */
    isShowing,

    /** Slide / cách hiện vừa đổi. */
    check(): void {
      const cover = getCover()
      if (cover === 'idle') {
        if (covered && timers.length === 0) timers = [setTimeout(() => set({ covered: false }), HIDE_MS), setTimeout(() => set({ on: false }), FORGET_MS)]
        return
      }
      clearTimers()
      set(cover === 'full' ? { covered: true } : { covered: false, on: false })
    },

    /** Đổi nguồn đang chiếu, đổi cảnh, zoom, xoay: cửa sổ nhỏ đi theo. */
    follow(): void {
      if (isShowing()) applyQuietly()
    },

    /** PUT /api/obs/camera-window */
    async update({ on: wanted, ...move }: CameraWindowPatch): Promise<CameraWindow> {
      if (wanted) {
        if (!obsReady()) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng. Chờ vài giây rồi bấm lại.')
        if (!covered) throw new ServiceError('conflict', 'Slide chưa chiếu toàn màn hình nên chưa cần cửa sổ nhỏ.')
        if (!getSources().items.some((item) => item.visible)) throw new ServiceError('conflict', 'Chưa có hình nào đang chiếu. Bấm tên camera hoặc video ở dưới trước, rồi bấm Bật.')
      }
      if (Object.keys(move).length > 0) {
        place = { ...place, ...move }
        save(place)
      }
      on = wanted ?? on
      try {
        await apply()
      } catch (error) {
        log.warn(`Cửa sổ nhỏ của camera trong OBS lỗi: ${message(error)}`)
        on = false
        applyQuietly()
        tell()
        throw new ServiceError('conflict', 'OBS chưa làm được cửa sổ nhỏ. Chờ vài giây rồi bấm lại.')
      }
      if (wanted !== undefined) log.info(`Cửa sổ nhỏ của camera / video: ${wanted ? 'bật' : 'tắt'}`)
      tell()
      return getState()
    },

    /** OBS vừa nối (lần trước bị tắt ngang có thể còn sót), hoặc sắp tắt hệ thống. Không ném lỗi. */
    async reset(): Promise<void> {
      on = false
      shown = true
      await apply().catch((error: unknown) => log.warn(`Chưa ẩn được cửa sổ nhỏ của camera trong OBS: ${message(error)}`))
      tell()
    },
    markDisconnected(): void {
      on = false
      tell()
    },
    stop: clearTimers,
  }
}

export type CameraWindowService = ReturnType<typeof createCameraWindow>
