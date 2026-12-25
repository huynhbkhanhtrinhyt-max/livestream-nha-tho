// Kiểu "Máy này" (Daniel chốt 25/12): máy chính vừa chiếu slide vừa phát live. Ghép phần đọc PowerPoint (localPowerpoint), FreeShow ở
// 127.0.0.1, màn hình máy chiếu trong OBS (obsScreen) và nút chuyển slide. Máy chiếu thấy gì thì live thấy vậy: theo cửa sổ trình chiếu
// nằm trên cùng (`front`). Hình chỉ hiện khi cửa sổ đó đang có gì để xem: thoát slide, FreeShow trống hoặc tắt cửa sổ chiếu là ẩn ngay,
// không để lộ màn hình nền lên live. hdmiService dựng lớp trong OBS theo `plan`.
import type { LocalScreen, LocalState, LyricsSlide, SlideStep } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { pictureBox, type Canvas } from './hdmiLayout'
import type { LocalPowerpoint, LocalPowerpointDeps, ProjectorTop } from './localPowerpoint'
import type { HdmiPlan } from './obsHdmi'
import { pickScreen, SCREEN_INPUT, type ObsScreen } from './obsScreen'
import { isProjecting, type FrontApp } from './projectors/localDevice'
import type { Device } from './projectors/projectorRegistry'
import type { ProjectorStore } from './projectors/projectorStore'

/** Cắm / rút máy chiếu, mở FreeShow giữa chừng: xem lại mỗi chừng này. */
export const WATCH_MS = 5_000
const ONE_SCREEN = 'Máy này đang có 1 màn hình. Cắm máy chiếu rồi bấm phím Windows + P, chọn Extend (Mở rộng).'
const NOTHING_OPEN = 'Chưa thấy PowerPoint hay FreeShow trên máy chính. Mở lên và bắt đầu chiếu rồi bấm lại.'
/** Đang chiếu mà không có cửa sổ nào ở màn hình máy chiếu. */
const NOT_ON_SCREEN: Record<Device['app'], string> = {
  freeshow: 'FreeShow chưa mở cửa sổ chiếu ra máy chiếu. Bấm vào FreeShow rồi bấm Ctrl + O.',
  powerpoint: 'PowerPoint đang chiếu ở màn hình khác. Trong PowerPoint: Slide Show (Trình chiếu) → Monitor (Màn hình) → chọn máy chiếu.',
}
const NOT_SHOWING = 'PowerPoint chưa trình chiếu (hoặc đã hết bài). Bấm F5 trong PowerPoint để chiếu.'

export interface LocalSlidesDeps {
  store: ProjectorStore
  screen: ObsScreen
  createReader: (events: Required<Pick<LocalPowerpointDeps, 'onSlide' | 'onClosed' | 'onTops'>>) => LocalPowerpoint
  /** PowerPoint / FreeShow trên máy chính (lyricsService.localDevice). */
  getDevice: () => Device | null
  onSlide: (slide: LyricsSlide) => void
  onClosed: () => void
  /** Cửa sổ trình chiếu nằm trên cùng vừa đổi: tính lại thứ lên hình (lyricsService.refreshDisplay). */
  onFront: () => void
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
  let screens: LocalScreen[] = []
  /** Cửa sổ trình chiếu trên cùng ở từng màn hình; null = chưa hỏi được Windows. */
  let tops: ProjectorTop[] | null = null
  const reader = deps.createReader({
    onSlide: deps.onSlide,
    onClosed: deps.onClosed,
    onTops(next) {
      if (JSON.stringify(next) === JSON.stringify(tops)) return
      tops = next
      if (active()) deps.onFront()
    },
  })
  let shown = false
  let timer: NodeJS.Timeout | null = null
  let watching = false

  const active = () => store.source() === 'local'
  const screenId = () => pickScreen(screens, store.local().screenId)
  const usesPicture = () => ['window', 'full'].includes(store.local().mode)

  /** Cửa sổ trình chiếu nằm trên cùng ở màn hình máy chiếu. */
  function front(): FrontApp {
    if (!tops) return undefined
    const id = screenId()?.toLowerCase()
    if (id === undefined) return tops[0]?.app ?? null
    const known = screens.map((s) => s.id.toLowerCase())
    // Mã màn hình của Windows không khớp mã nào của OBS: coi như chưa biết, đừng ẩn nhầm.
    if (tops.length > 0 && !tops.some((top) => known.includes(top.screen.toLowerCase()))) return undefined
    return tops.find((top) => top.screen.toLowerCase() === id)?.app ?? null
  }

  function visible(): boolean {
    if (!active() || !usesPicture() || screenId() === null || front() === null) return false
    const device = getDevice()
    // FreeShow khoá bằng mật khẩu: không biết đang trống hay không, nhưng cửa sổ chiếu đang mở thì cứ lấy hình.
    return isProjecting(device) || (front() === 'freeshow' && Boolean(device?.problem))
  }

  /** Câu cho người vận hành khi đang chiếu mà live không lấy được hình. */
  function problem(): string | null {
    if (!usesPicture() || screens.length === 0) return null
    if (screenId() === null) return ONE_SCREEN
    const device = getDevice()
    return active() && front() === null && device && isProjecting(device) ? NOT_ON_SCREEN[device.app] : null
  }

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
    front,
    plan(canvas: Canvas): HdmiPlan {
      const { mode, corner, size, chroma } = store.local()
      return { inputName: SCREEN_INPUT, picture: pictureBox(mode, corner, size, canvas), chroma, screen: { prepare, visible } }
    },
    getState(): LocalState {
      return { settings: store.local(), screens, screenId: screenId(), deviceId: active() ? (getDevice()?.id ?? null) : null, problem: problem() }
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
