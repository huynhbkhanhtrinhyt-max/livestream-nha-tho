// Thiết bị trình chiếu (Daniel chốt 16/12, nhiều máy + FreeShow 18/12, qua HDMI 21/12): mỗi máy chiếu slide là 1 dòng
// (projectorRegistry nhận slide/ảnh), chọn 1 máy lên hình, mỗi máy nhớ cách hiện riêng (projectorStore). Trang
// /loi-bai-hat (lớp trong OBS) vẽ theo `display` (projectorDisplay); qua HDMI thì hdmiService quyết định (getRoute).
import { EventEmitter } from 'node:events'
import { DEFAULT_HDMI_STATE, DEFAULT_LOCAL_STATE, DEFAULT_PROJECTOR_SETTINGS } from '../../../shared/protocol'
import type { HdmiState, LocalState, LyricsSlide, LyricsState, OverlayDisplay, ProjectorApp, ProjectorSettingsPatch, SlideSource } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { LOCAL_FREESHOW_ID, LOCAL_PPT_ID, LOCAL_PPT_NAME, pickLocalDevice, type FrontApp } from './projectors/localDevice'
import { NETWORK_ROUTE, routedDisplay, toView, type DisplayRoute } from './projectors/projectorDisplay'
import { createProjectorRegistry, FREESHOW_PREFIX, type Device } from './projectors/projectorRegistry'
import { createProjectorStore, type ProjectorStore } from './projectors/projectorStore'

export { IMAGE_GRACE_MS } from './projectors/projectorDisplay'
export { SENDER_TIMEOUT_MS } from './projectors/projectorRegistry'
const SWEEP_MS = 5_000
/**
 * Vừa bật server: chờ máy đã chọn lần trước nối lại chừng này rồi mới cho máy khác tự lên hình. Không chờ thì máy nối
 * trước (thường là FreeShow trên máy chính, quét trước) chiếm chỗ laptop đã chọn và ghi đè lựa chọn.
 */
export const BOOT_GRACE_MS = 45_000

export interface LyricsServiceOptions {
  store?: ProjectorStore
  /** OBS đã có lớp "Lời bài hát" chưa (null = chưa nối OBS). */
  getInObs?: () => boolean | null
  isScanning?: () => boolean
  /** Bật/tắt nhận ảnh khung hình của 1 máy FreeShow (chỉ máy đang lên hình ở chế độ ảnh). */
  setFrames?: (host: string, on: boolean) => void
  /** Nhận slide qua mạng, HDMI hay máy này (hdmiService). */
  getRoute?: () => DisplayRoute
  getHdmi?: () => { source: SlideSource; hdmi: HdmiState; local: LocalState }
  /** Kiểu "Máy này": vẽ gì (localPicture.localDisplay). Không có thì vẽ như dây HDMI. */
  drawLocal?: (device: Device | null) => OverlayDisplay | null
  /** Kiểu "Máy này": cửa sổ trình chiếu nào đang nằm trên ở màn hình máy chiếu (localSlides.front). */
  getLocalFront?: () => FrontApp
  now?: () => number
}

export function createLyricsService(options: LyricsServiceOptions = {}) {
  const { store = createProjectorStore(), getInObs = () => null, isScanning = () => false } = options
  const { setFrames = () => {}, now = Date.now, getRoute = () => NETWORK_ROUTE, getLocalFront = () => undefined, drawLocal } = options
  const { getHdmi = () => ({ source: 'network' as const, hdmi: DEFAULT_HDMI_STATE, local: DEFAULT_LOCAL_STATE }) } = options
  const events = new EventEmitter<{ change: []; display: [OverlayDisplay | null] }>()
  let shown: OverlayDisplay | null = null
  let framesHost: string | null = null
  let sweepTimer: NodeJS.Timeout | null = null
  let bootTimer: NodeJS.Timeout | null = null
  let bootUntil = 0

  const registry = createProjectorRegistry({
    now,
    onUpdate: () => refresh(),
    // Máy lên hình chưa chọn hoặc đã mất nối (vd FreeShow laptop tắt, giờ chiếu ở máy chính) mà máy vừa nối là máy
    // duy nhất đang nối thì đưa luôn máy đó lên hình. Có từ 2 máy cùng nối thì để người điều khiển chọn.
    // Vừa bật server mà đã có máy chọn từ trước: chờ máy đó (BOOT_GRACE_MS), hết giờ mới xét lại (adoptLoneDevice).
    onOnline: (device) => {
      // PowerPoint của kiểu "Máy này" không nằm trong việc chọn máy qua mạng.
      if (device.id === LOCAL_PPT_ID) return
      const onlineCount = [...devices.values()].filter((d) => d.online).length
      const waitSaved = store.activeId() !== null && now() < bootUntil
      if (!active()?.online && onlineCount === 1 && !waitSaved) store.setActive(device.id)
    },
  })
  const { devices } = registry

  const active = () => devices.get(store.activeId() ?? '') ?? null
  const localDevice = (): Device | null => pickLocalDevice(devices, getLocalFront())

  function refresh(): void {
    const route = getRoute()
    const device = route.source === 'local' ? localDevice() : active()
    const settings = device ? store.settingsOf(device.id) : DEFAULT_PROJECTOR_SETTINGS
    const { display: next, wantsImages } = route.source === 'local' && drawLocal ? { display: drawLocal(device), wantsImages: false } : routedDisplay(route, device, settings, now())
    if (JSON.stringify(next) !== JSON.stringify(shown)) {
      shown = next
      events.emit('display', next)
    }
    // Ảnh khung hình FreeShow chỉ cần khi máy đó đang lên hình (qua mạng) ở chế độ Cửa sổ nhỏ / Toàn màn hình.
    const wanted = device?.app === 'freeshow' && device.online && wantsImages ? device.id.slice(FREESHOW_PREFIX.length) : null
    if (wanted !== framesHost) {
      if (framesHost) setFrames(framesHost, false)
      if (wanted) setFrames(wanted, true)
      framesHost = wanted
    }
    events.emit('change')
  }

  /** Hết giờ chờ máy đã chọn: máy đó vẫn chưa nối mà chỉ có đúng 1 máy đang nối thì đưa máy này lên hình. */
  function adoptLoneDevice(): void {
    bootTimer = null
    if (active()?.online) return
    const online = [...devices.values()].filter((d) => d.online)
    if (online.length !== 1) return
    store.setActive(online[0].id)
    refresh()
  }

  function getState(): LyricsState {
    const views = [...devices.values()].map((d) => toView(d, store.settingsOf(d.id)))
    views.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, 'vi'))
    return { activeId: store.activeId(), projectors: views, display: shown, inObs: getInObs(), scanning: isScanning(), ...getHdmi() }
  }

  function known(id: string): Device {
    const device = devices.get(id)
    if (!device) throw new ServiceError('bad-request', 'Không thấy máy trình chiếu này. Bấm F5 (điện thoại: kéo màn hình xuống) rồi thử lại.')
    return device
  }

  return {
    pushSlide: registry.pushSlide,
    pushImage: registry.pushImage,
    freeshowHost: registry.freeshowHost,
    freeshowSlide: registry.freeshowSlide,
    freeshowFrame: registry.freeshowFrame,

    /** Kiểu "Máy này" (25/12): PowerPoint / FreeShow mở ngay trên máy chính. */
    localDevice,
    /** Phần mềm đang mở trên máy chính (FreeShow khoá Stage bằng mật khẩu vẫn tính). */
    localApps(): ProjectorApp[] {
      const freeshow = devices.get(LOCAL_FREESHOW_ID)
      return [...(devices.get(LOCAL_PPT_ID)?.online ? (['powerpoint'] as const) : []), ...(freeshow?.online || freeshow?.problem ? (['freeshow'] as const) : [])]
    },
    /** Bài FreeShow phần mềm tự chiếu; null = thôi chiếu. */
    pushOwnShow: registry.ownShow,
    pushLocalSlide: (slide: LyricsSlide): void => registry.pushSlide(LOCAL_PPT_NAME, slide),
    closeLocal(): void {
      if (devices.delete(LOCAL_PPT_ID)) refresh()
    },

    /** Ảnh slide của máy đang lên hình (GET /api/slide-image.jpg). */
    imageData: (): Buffer | null => active()?.image?.data ?? null,

    /** PUT /api/lyrics/active: chọn máy lên hình (null = không máy nào). */
    select(id: string | null): LyricsState {
      if (id !== null) known(id)
      store.setActive(id)
      log.info(`Trình chiếu lên hình: ${id ? known(id).name : 'không máy nào'}`)
      refresh()
      return getState()
    },
    /** PUT /api/lyrics/projectors/:id: đổi cách hiện của 1 máy. */
    updateSettings(id: string, patch: ProjectorSettingsPatch): LyricsState {
      known(id)
      store.update(id, patch)
      refresh()
      return getState()
    },
    /** Gỡ máy đã mất nối khỏi bảng (nối lại thì máy tự hiện lại, cách hiện về mặc định). */
    remove(id: string): LyricsState {
      if (known(id).online) {
        throw new ServiceError('conflict', 'Máy này đang nối nên chưa gỡ được. Tắt phần mềm trình chiếu trên máy đó trước.')
      }
      devices.delete(id)
      store.forget(id)
      refresh()
      return getState()
    },

    getState,
    /** Tính lại thứ lên hình (hdmiService đổi cách nhận slide). */
    refreshDisplay: (): void => refresh(),
    /** Báo trang điều khiển (vd bắt đầu / xong lượt tìm máy FreeShow). */
    notifyChange: (): void => void events.emit('change'),
    /** Cho trang /loi-bai-hat vừa mở (OBS vừa bật). */
    currentDisplay: (): OverlayDisplay | null => shown,
    onDisplay(listener: (display: OverlayDisplay | null) => void): () => void {
      events.on('display', listener)
      return () => events.off('display', listener)
    },
    onChange(listener: () => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },

    sweep: registry.sweep,
    start(): void {
      sweepTimer ??= setInterval(registry.sweep, SWEEP_MS)
      if (bootUntil === 0) {
        bootUntil = now() + BOOT_GRACE_MS
        bootTimer = setTimeout(adoptLoneDevice, BOOT_GRACE_MS)
      }
    },
    stop(): void {
      if (sweepTimer) clearInterval(sweepTimer)
      if (bootTimer) clearTimeout(bootTimer)
      sweepTimer = bootTimer = null
      registry.stop()
    },
  }
}

export type LyricsService = ReturnType<typeof createLyricsService>
