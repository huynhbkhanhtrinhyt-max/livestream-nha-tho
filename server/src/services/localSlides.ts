// Kiểu "Máy này" (Daniel chốt 25/12): máy chính vừa chiếu slide vừa phát live. Ghép phần đọc PowerPoint (localPowerpoint), FreeShow ở
// 127.0.0.1, màn hình máy chiếu trong OBS (obsScreen) và nút chuyển slide. Hình chỉ hiện khi đang trình chiếu: thoát slide là ẩn
// ngay, không để lộ màn hình nền lên live. hdmiService dựng lớp trong OBS theo `plan`.
import type { LocalScreen, LocalState, LyricsSlide, SlideStep } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { pictureBox, type Canvas } from './hdmiLayout'
import type { LocalPowerpoint } from './localPowerpoint'
import type { HdmiPlan } from './obsHdmi'
import { pickScreen, SCREEN_INPUT, type ObsScreen } from './obsScreen'
import { isProjecting } from './projectors/localDevice'
import type { Device } from './projectors/projectorRegistry'
import type { ProjectorStore } from './projectors/projectorStore'

/** Cắm / rút máy chiếu, mở FreeShow giữa chừng: xem lại mỗi chừng này. */
export const WATCH_MS = 5_000
const ONE_SCREEN = 'Máy này đang có 1 màn hình. Cắm máy chiếu rồi bấm phím Windows + P, chọn Extend (Mở rộng).'
const NOTHING_OPEN = 'Chưa thấy PowerPoint hay FreeShow trên máy chính. Mở lên và bắt đầu chiếu rồi bấm lại.'
const NOT_SHOWING = 'PowerPoint chưa trình chiếu (hoặc đã hết bài). Bấm F5 trong PowerPoint để chiếu.'

export interface LocalSlidesDeps {
  store: ProjectorStore
  screen: ObsScreen
  createReader: (events: { onSlide: (slide: LyricsSlide) => void; onClosed: () => void }) => LocalPowerpoint
  /** PowerPoint / FreeShow trên máy chính (lyricsService.localDevice). */
  getDevice: () => Device | null
  onSlide: (slide: LyricsSlide) => void
  onClosed: () => void
  stepFreeshow: (step: SlideStep) => Promise<void>
  /** FreeShow vừa mở trên máy chính: thấy ngay, không chờ lượt quét mỗi phút. */
  findFreeshow: () => Promise<void>
  obsReady: () => boolean
  /** Hiện / ẩn nhanh hình máy chiếu trong OBS (obsHdmi.show). */
  showPicture: (visible: () => boolean) => Promise<void>
  /** Danh sách màn hình đổi: dựng lại lớp trong OBS (hdmiService.refreshObs). */
  onScreens: () => Promise<void>
}

export function createLocalSlides(deps: LocalSlidesDeps) {
  const { store, screen, getDevice, stepFreeshow } = deps
  const reader = deps.createReader({ onSlide: deps.onSlide, onClosed: deps.onClosed })
  let screens: LocalScreen[] = []
  let shown = false
  let timer: NodeJS.Timeout | null = null
  let watching = false

  const active = () => store.source() === 'local'
  const screenId = () => pickScreen(screens, store.local().screenId)
  const usesPicture = () => ['window', 'full'].includes(store.local().mode)
  const visible = () => active() && usesPicture() && screenId() !== null && isProjecting(getDevice())

  async function prepare(sceneName: string): Promise<void> {
    await screen.ensure(sceneName)
    screens = await screen.screens()
    const id = screenId()
    if (id) await screen.use(id)
  }

  async function watch(): Promise<void> {
    if (watching) return
    watching = true
    try {
      await deps.findFreeshow()
      if (!deps.obsReady()) return
      const next = await screen.screens().catch(() => null) // nguồn bị xoá trong OBS: dựng lại
      if (JSON.stringify(next) !== JSON.stringify(screens)) await deps.onScreens()
    } catch (error) {
      log.warn(`Xem lại màn hình máy chiếu bị lỗi: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      watching = false
    }
  }

  /** Bật / tắt phần đọc theo kiểu nhận slide đang chọn. */
  function sync(): void {
    if (active()) {
      reader.start()
      timer ??= setInterval(() => void watch(), WATCH_MS)
      return
    }
    reader.stop()
    if (timer) clearInterval(timer)
    timer = null
    shown = false
  }

  return {
    sync,
    plan(canvas: Canvas): HdmiPlan {
      const { mode, corner, size, chroma } = store.local()
      return { inputName: SCREEN_INPUT, picture: pictureBox(mode, corner, size, canvas), chroma, screen: { prepare, visible } }
    },
    getState(): LocalState {
      const oneScreen = usesPicture() && screens.length > 0 && screenId() === null
      return { settings: store.local(), screens, screenId: screenId(), deviceId: active() ? (getDevice()?.id ?? null) : null, problem: oneScreen ? ONE_SCREEN : null }
    },
    /** Slide vừa đổi (lyricsService.onChange): bắt đầu / thoát trình chiếu thì hiện / ẩn hình ngay. */
    slideChanged(): void {
      if (visible() === shown) return
      shown = visible()
      if (deps.obsReady()) deps.showPicture(visible).catch(() => log.warn('OBS chưa hiện / ẩn được hình máy chiếu'))
    },
    /** POST /api/lyrics/step */
    async step(step: SlideStep): Promise<void> {
      if (!active()) throw new ServiceError('conflict', 'Nút chuyển slide chỉ dùng khi chọn "Máy này".')
      const device = getDevice()
      if (!device?.online) throw new ServiceError('not-ready', device?.problem ?? NOTHING_OPEN)
      if (device.app === 'freeshow') return stepFreeshow(step)
      // Đã qua slide cuối (màn đen "hết bài") thì vẫn cho bấm Trước để quay lại.
      if (step === 'next' && !isProjecting(device)) throw new ServiceError('not-ready', NOT_SHOWING)
      reader.step(step)
    },
    /** Mất OBS: chưa biết có màn hình nào. */
    markDisconnected(): void {
      screens = []
    },
    stop(): void {
      reader.stop()
      if (timer) clearInterval(timer)
      timer = null
    },
  }
}

export type LocalSlides = ReturnType<typeof createLocalSlides>
