// Đồ dùng chung cho test của localSlides: màn hình, slide giả, service ghép với OBS / script đọc giả.
import { vi } from 'vitest'
import type { FreeshowApi, LocalScreen, LyricsSlide } from '../../../shared/protocol'
import type { ProjectorTop } from './localPowerpoint'
import { createLocalSlides } from './localSlides'
import { createLyricsService } from './lyricsService'
import { SCREEN_INPUT } from './obsScreen'
import { WINDOW_INPUT } from './obsWindow'
import { createProjectorStore } from './projectors/projectorStore'

export const MAIN: LocalScreen = { id: 'm1', name: 'Màn hình máy (1920×1080)', primary: true }
export const BEAMER: LocalScreen = { id: 'm2', name: 'EPSON (1920×1080)', primary: false }
export const slide = (index: number | null, text = 'Đêm thánh vô cùng\nGiây phút tưng bừng'): LyricsSlide => ({ text: index ? text : '', index, total: index ? 5 : null, graphic: false })
export const fsSlide = (index: number | null) => ({ text: 'Chúa đến', index, total: 3, showName: 'Chúa đến', category: 'song', group: 'verse', isFirst: false, hasBackground: false, temp: false, mainLine: null, showing: index !== null })

export function setup(screens: LocalScreen[] = [MAIN, BEAMER]) {
  const store = createProjectorStore()
  store.setSource('local')
  store.updateLocal({ mode: 'full' })
  const lyrics = createLyricsService({
    store,
    getRoute: () => ({ source: store.source(), hdmiMode: store.local().mode }),
    getLocalFront: () => local.front(),
  })
  let tops: (next: ProjectorTop[] | null, busy: boolean) => void = () => {}
  let screensMoved: () => void = () => {}
  let monitors: (count: number) => void = () => {}
  const reader = { start: vi.fn(), stop: vi.fn(), step: vi.fn(), hold: vi.fn(), ask: vi.fn(async () => ({})) }
  const screen = { ensure: vi.fn(async () => {}), layout: vi.fn(async () => 'như lúc đầu'), screens: vi.fn(async () => screens), use: vi.fn(async () => {}) }
  const window = { ensure: vi.fn(async () => {}), use: vi.fn(async () => {}) }
  const pictures: boolean[] = []
  const stepFreeshow = vi.fn(async () => {})
  const onScreens = vi.fn(async () => {})
  const findFreeshow = vi.fn(async () => {})
  const own = { app: vi.fn((): ProjectorTop['app'] => 'freeshow'), file: vi.fn((): string | null => null), active: vi.fn(() => false), covers: vi.fn(() => true), step: vi.fn() }
  const onTakeover = vi.fn()
  const freeshowSetup = { check: vi.fn(async () => {}), isBlocked: vi.fn(() => false), isRefused: vi.fn(() => false), api: vi.fn((): FreeshowApi => 'on'), fix: vi.fn(async () => {}) }
  const local = createLocalSlides({
    store,
    screen,
    window,
    createReader: (events) => {
      tops = events.onTops
      screensMoved = events.onScreens
      monitors = events.onMonitors
      return reader
    },
    getDevice: lyrics.localDevice,
    onSlide: lyrics.pushLocalSlide,
    onClosed: lyrics.closeLocal,
    onFront: lyrics.refreshDisplay,
    stepFreeshow,
    own,
    onTakeover,
    findFreeshow,
    openApps: lyrics.localApps,
    freeshowSetup,
    obsReady: () => true,
    // Nguồn nào trong cảnh phụ đang được cho hiện (giống obsHdmi.show duyệt từng nguồn).
    showPicture: async (visible) => void pictures.push([SCREEN_INPUT, WINDOW_INPUT].some(visible)),
    onScreens,
  })
  lyrics.onChange(local.slideChanged)
  const plan = () => local.plan({ width: 1920, height: 1080 })
  /** Cửa sổ trình chiếu trên cùng ở màn hình máy chiếu (m2). */
  const top = (app: ProjectorTop['app'] | null, screenId = 'M2', handle = 7, busy = false, off = false) =>
    tops(app ? [{ app, screen: screenId, handle, off, window: `${app}:lop:${app}.exe` }] : [], busy)
  return { top, screensMoved: () => screensMoved(), monitors: (count: number) => monitors(count), tops: (next: ProjectorTop[] | null) => tops(next, false), window, store, lyrics, local, reader, screen, pictures, stepFreeshow, onScreens, findFreeshow, freeshowSetup, own, onTakeover, plan }
}
