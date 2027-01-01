// Kiểu "Máy này" (Daniel chốt 25/12): máy chính vừa chiếu slide vừa phát live. Ghép phần đọc PowerPoint (localPowerpoint), FreeShow ở
// 127.0.0.1, màn hình máy chiếu trong OBS (obsScreen) và nút chuyển slide. Máy chiếu thấy gì thì live thấy vậy: theo cửa sổ trình chiếu
// nằm trên cùng (`front`). Hình chỉ hiện khi cửa sổ đó đang có gì để xem: thoát slide, FreeShow trống hoặc tắt cửa sổ chiếu là ẩn ngay,
// không để lộ màn hình nền lên live. hdmiService dựng lớp trong OBS theo `plan`.
// Máy chỉ có 1 màn hình, hoặc máy chiếu để kiểu Nhân bản (Daniel chốt 26/12): OBS quay thẳng cửa sổ đang chiếu (obsWindow), bị che vẫn có hình.
import { DEFAULT_LOCAL_STATE, type LocalScreen, type LocalState, type SlideStep } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { pictureBox, type Canvas } from './hdmiLayout'
import type { ProjectorTop } from './localPowerpoint'
import type { HdmiPlan } from './obsHdmi'
import { checkStep, describeLocalProblem } from './localProblems'
import type { LocalSlidesDeps } from './localSlidesDeps'
import { pickScreen, SCREEN_INPUT } from './obsScreen'
import { WINDOW_INPUT } from './obsWindow'
import { findFront } from './projectors/frontWindow'
import { isProjecting, type FrontApp } from './projectors/localDevice'
import { createScreenWatch } from './screenWatch'

export function createLocalSlides(deps: LocalSlidesDeps) {
  const { store, screen, window, getDevice, own } = deps
  let screens: LocalScreen[] = []
  let monitors: number | null = null // Windows báo, biết cả khi chưa mở OBS
  let layout: string | null = null // cách xếp màn hình lúc hỏi `screens` (obsScreen.layout)
  /** Cửa sổ trình chiếu trên cùng ở từng màn hình; null = chưa hỏi được Windows. */
  let tops: ProjectorTop[] | null = null
  /** PowerPoint đang bận: cửa sổ chiếu có đó mà chưa đọc được slide mấy. */
  let busy = false
  let playing: string | null = null // đường dẫn bài PowerPoint đang chiếu
  const reader = deps.createReader({
    onSlide: deps.onSlide,
    onClosed: deps.onClosed,
    onScreens: () => screenWatch.now(),
    onMonitors: (count) => ((monitors = count), holdWindow()),
    onTops(next, nextBusy, nextPlaying = null) {
      if (nextBusy === busy && nextPlaying === playing && JSON.stringify(next) === JSON.stringify(tops)) return
      busy = nextBusy
      playing = nextPlaying
      const [before, nothing] = [showWindow(), !frontWindow()]
      tops = next
      if (!active()) return
      if (own.active() && nothing && frontWindow()?.app === 'powerpoint') deps.onTakeover()
      if (showWindow() !== before) void pointWindow()
      deps.onFront()
    },
  })
  let [shown, watching] = [false, false]

  const active = () => store.source() === 'local'
  const screenId = () => pickScreen(screens, store.local().screenId)
  const freeshowOpen = () => deps.openApps().includes('freeshow')
  const usesPicture = () => ['window', 'full'].includes(store.local().mode)
  /** Chỉ có màn hình chính: quay cửa sổ đang chiếu thay cho quay màn hình. Chưa hỏi được OBS thì tin Windows. */
  const oneScreen = () => (screens.length > 0 ? screenId() === null : monitors === 1)
  const inputName = () => (oneScreen() ? WINDOW_INPUT : SCREEN_INPUT)
  /** Cửa sổ đang chiếu; đổi cửa sổ (thoát rồi chiếu lại) thì khác mã dù cùng tiêu đề. */
  const showWindow = () => (tops?.[0]?.window ? `${tops[0].handle}|${tops[0].window}` : null)

  async function pointWindow(): Promise<void> {
    const target = tops?.[0]?.window
    if (!target || !oneScreen() || !deps.obsReady()) return
    await window.use(target).catch(() => log.warn('OBS chưa trỏ được vào cửa sổ trình chiếu'))
  }

  /** Cửa sổ trình chiếu nằm trên cùng ở màn hình máy chiếu. */
  const frontWindow = () => findFront(tops, screens, screenId())
  /** Cửa sổ của chính PowerPoint / FreeShow. */
  const appFront = (): FrontApp => frontWindow()?.app ?? (tops && frontWindow() === null ? null : undefined)
  const front = (): FrontApp => (own.active() ? own.app() : appFront())

  /** Bài tự chiếu vừa bấm, chưa phủ kín: hình máy chiếu đang hiện thì giữ lại ở dưới, tắt sớm là lộ camera / màn đen (31/12). */
  const underOwn = () => shown && own.active() && !own.covers() && Boolean(appFront())
  /** Trên máy chiếu đang có slide / hình thật (không tính cửa sổ chiếu đang trống). */
  function projecting(): boolean {
    // Bài tự chiếu thì lớp trong OBS tự vẽ, không quay máy chiếu.
    if (!active() || own.active() || front() === null) return false
    if (busy && front() === 'powerpoint') return true
    // FreeShow khoá bằng mật khẩu: không biết đang trống hay không, nhưng cửa sổ chiếu đang mở thì cứ lấy hình.
    return isProjecting(getDevice()) || (front() === 'freeshow' && Boolean(getDevice()?.problem))
  }
  const visible = () => usesPicture() && (oneScreen() ? Boolean(showWindow()) : screenId() !== null) && (underOwn() || projecting())

  function trouble() {
    if (own.active()) return { problem: null, freeshowFix: false }
    const device = getDevice()
    return describeLocalProblem({
      active: active(),
      usesPicture: usesPicture(),
      screens: screens.length,
      oneScreen: oneScreen(),
      seesWindows: tops !== null,
      front: front(),
      projecting: device && isProjecting(device) ? device.app : null,
      freeshowOpen: freeshowOpen(),
      freeshowBlocked: deps.freeshowSetup.isBlocked() || deps.freeshowSetup.isRefused(),
      freeshowApi: deps.freeshowSetup.api(),
    })
  }

  async function prepare(sceneName: string): Promise<void> {
    await screen.ensure(sceneName)
    layout = await screen.layout()
    screens = await screen.screens()
    const id = screenId()
    if (id) await screen.use(id)
    else if (oneScreen()) {
      await window.ensure(sceneName)
      await pointWindow()
    }
    holdWindow()
  }

  /** Máy 1 màn hình: slide nằm phía sau, không che màn hình điều khiển, dù chưa mở OBS hay đang để Tắt / Lời tự động (Daniel gặp 31/12). */
  const holdWindow = () => reader.hold(active() && oneScreen())

  async function watch(): Promise<void> {
    if (watching) return
    watching = true
    try {
      await deps.findFreeshow()
      await deps.freeshowSetup.check(freeshowOpen())
      if (!deps.obsReady()) return
      const now = await screen.layout().catch(() => null) // null: nguồn bị xoá trong OBS, dựng lại
      if (now !== null && now === layout) return
      const next = now === null ? null : await screen.screens().catch(() => null)
      if (JSON.stringify(next) !== JSON.stringify(screens)) await deps.onScreens()
      layout = now ?? layout // dựng lại bị lỗi thì không tới đây: lượt sau thử lại
    } catch (error) {
      log.warn(`Xem lại màn hình máy chiếu bị lỗi: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      watching = false
    }
  }

  const screenWatch = createScreenWatch(watch)
  /** Bật / tắt phần đọc theo kiểu nhận slide đang chọn. */
  function sync(): void {
    if (active()) {
      reader.start()
      void deps.freeshowSetup.check(freeshowOpen())
      screenWatch.start()
      return
    }
    reader.stop()
    screenWatch.stop()
    shown = false
  }

  return {
    sync,
    front,
    appFront,
    active,
    /** Mã cửa sổ slide đang chiếu (0 = chưa biết), null = không chiếu gì (localPicture.planStage). */
    slideWindow: (): number | null => (projecting() ? (frontWindow()?.handle ?? 0) : null),
    /** Bảng slide hỏi PowerPoint (powerpointDeck.ts). */
    askPowerpoint: reader.ask,
    playing: (): string | null => own.file() ?? playing,
    oneScreen,
    /** Bấm chiếu là FreeShow báo lỗi: máy 1 màn hình mà cửa sổ chiếu của nó còn đặt ở màn hình chính. */
    freeshowBlocked: (): boolean => oneScreen() && deps.freeshowSetup.isBlocked(),
    plan(canvas: Canvas): HdmiPlan {
      const { mode, corner, size } = store.local()
      const layer = { prepare, visible, inputName, keep: [SCREEN_INPUT] }
      return { inputName: SCREEN_INPUT, picture: pictureBox(mode, corner, size, canvas), screen: layer }
    },
    /** `folderStamp`, `showsStamp`, `music`, `deckPrep`, `freeshowPrep`, `slideStyle`: liveSlides ghép vào. */
    getState(): Omit<LocalState, 'folderStamp' | 'showsStamp' | 'music' | 'deckPrep' | 'freeshowPrep' | 'slideStyle'> {
      const base = { settings: store.local(), screens, screenId: screenId() }
      if (!active()) return { ...DEFAULT_LOCAL_STATE, ...base }
      return { ...base, deviceId: getDevice()?.id ?? null, openApps: deps.openApps(), front: front() ?? null, playing: own.file() ?? playing, asPicture: own.file() !== null, freeshowApi: deps.freeshowSetup.api(), offScreen: !own.active() && oneScreen() && Boolean(tops?.[0]?.off), ownShow: (own.active() && own.app() === 'freeshow') || !freeshowOpen(), ...trouble() }
    },
    /** Slide vừa đổi (lyricsService.onChange): bắt đầu / thoát trình chiếu thì hiện / ẩn hình ngay. */
    slideChanged(): void {
      if (visible() === shown) return
      shown = visible()
      if (deps.obsReady()) deps.showPicture((name) => name === inputName() && visible()).catch(() => log.warn('OBS chưa hiện / ẩn được hình máy chiếu'))
    },
    /** POST /api/lyrics/step */
    async step(step: SlideStep): Promise<void> {
      if (!active()) throw new ServiceError('conflict', 'Nút chuyển slide chỉ dùng khi chọn "Máy này".')
      if (own.active()) return own.step(step)
      if (checkStep(getDevice(), step).app === 'freeshow') return deps.stepFreeshow(step)
      reader.step(step)
    },
    /** POST /api/lyrics/freeshow-fix */
    async fixFreeshow(): Promise<void> {
      if (!trouble().freeshowFix) throw new ServiceError('conflict', 'FreeShow đang chiếu được rồi, không cần chỉnh.')
      await deps.freeshowSetup.fix(oneScreen())
    },
    markDisconnected: (): void => void ((screens = []), holdWindow()),
    stop(): void {
      reader.stop()
      screenWatch.stop()
    },
  }
}

export type LocalSlides = ReturnType<typeof createLocalSlides>
