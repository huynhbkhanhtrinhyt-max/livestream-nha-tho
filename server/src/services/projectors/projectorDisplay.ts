// Hàm thuần của "Thiết bị trình chiếu": từ slide + ảnh của máy đang lên hình và cách hiện của máy đó, tính thứ cần vẽ
// lên hình live (trang /loi-bai-hat) và dòng hiện trong bảng máy của trang điều khiển.
import {
  classifySlide,
  layoutLyrics,
  parseTitle,
  type OverlayDisplay,
  type ProjectionMode,
  type ProjectorApp,
  type ProjectorSettings,
  type ProjectorView,
  type SlideContext,
  type SlideSource,
} from '../../../../shared/protocol'

/** Đổi slide mà ảnh mới chưa tới: giữ ảnh cũ chừng này (đỡ nháy camera), quá thì ẩn (ẩn còn hơn hiện sai slide). */
export const IMAGE_GRACE_MS = 3_000

export interface ProjectorSlide {
  text: string
  /** Vị trí slide (1-based); null = không chiếu gì. */
  index: number | null
  total: number | null
  ctx: SlideContext
}

export interface ProjectorImage {
  version: number
  /** Slide của ảnh này và lúc nhận ảnh (ảnh nhận trước lần đổi slide gần nhất là ảnh cũ). */
  index: number
  takenAt: number
  data: Buffer
}

export interface ProjectorDevice {
  id: string
  name: string
  app: ProjectorApp
  online: boolean
  problem: string | null
  slide: ProjectorSlide | null
  /** FreeShow: cửa sổ chiếu có gì để xem (kể cả chỉ có hình / video nền). PowerPoint: xem `slide`. */
  showing: boolean
  slideChangedAt: number
  image: ProjectorImage | null
}

/** Ảnh có đúng slide đang chiếu không (vừa đổi slide thì cho dùng tạm ảnh cũ trong IMAGE_GRACE_MS). */
function freshImage(device: ProjectorDevice, now: number): ProjectorImage | null {
  const { image, slide } = device
  if (!image || !slide) return null
  const current = image.index === slide.index && image.takenAt >= device.slideChangedAt
  return current || now - device.slideChangedAt < IMAGE_GRACE_MS ? image : null
}

/** Thứ vẽ lên hình; null = không có gì (chỉ thấy camera). `device` = máy đang lên hình (null nếu chưa chọn / mất nối). */
export function computeDisplay(
  device: ProjectorDevice | null,
  settings: ProjectorSettings,
  now: number,
): OverlayDisplay | null {
  const slide = device?.online ? device.slide : null
  if (!device || !slide || slide.index === null || settings.mode === 'off') return null
  if (settings.mode === 'window' || settings.mode === 'full') {
    const image = freshImage(device, now)
    if (!image) return null
    const { corner, size, chroma } = settings
    return { kind: 'slide', size: settings.mode, corner, scale: size, chroma, version: image.version }
  }
  const kind = classifySlide(slide.text, slide.ctx)
  if (kind === 'lyrics') return { kind: 'lyrics', lines: layoutLyrics(slide.text) }
  if (kind === 'title') return { kind: 'title', ...parseTitle(slide.text, slide.ctx) }
  return null
}

/** Nhận slide qua mạng, HDMI (21/12) hay từ máy này (25/12). */
export interface DisplayRoute {
  source: SlideSource
  /** Cách hiện khi hình do OBS vẽ (dây HDMI, máy này). */
  hdmiMode: ProjectionMode
}

export const NETWORK_ROUTE: DisplayRoute = { source: 'network', hdmiMode: 'off' }

/**
 * Thứ lớp "Lời bài hát" vẽ + có cần ảnh khung hình FreeShow không. Qua HDMI / máy này: hình (Cửa sổ nhỏ / Toàn màn hình) do OBS vẽ;
 * lớp này chỉ vẽ Lời tự động, luôn lấy chữ qua mạng từ máy đang chọn (Daniel chốt 24/12).
 */
export function routedDisplay(
  route: DisplayRoute,
  device: ProjectorDevice | null,
  settings: ProjectorSettings,
  now: number,
): { display: OverlayDisplay | null; wantsImages: boolean } {
  if (route.source === 'network') {
    const display = computeDisplay(device, settings, now)
    return { display, wantsImages: settings.mode === 'window' || settings.mode === 'full' }
  }
  if (route.hdmiMode !== 'lyrics') return { display: null, wantsImages: false }
  return { display: computeDisplay(device, { ...settings, mode: 'lyrics' }, now), wantsImages: false }
}

/** Một dòng trong bảng "Thiết bị trình chiếu". */
export function toView(device: ProjectorDevice, settings: ProjectorSettings): ProjectorView {
  const slide = device.online && device.slide?.index ? device.slide : null
  return {
    id: device.id,
    name: device.name,
    app: device.app,
    online: device.online,
    problem: device.problem,
    settings,
    showing: device.online && device.showing,
    slide: slide
      ? {
          text: slide.text,
          index: slide.index,
          total: slide.total,
          kind: classifySlide(slide.text, slide.ctx),
          showName: slide.ctx.showName ?? null,
          hasImage: device.image !== null && device.image.index === slide.index && device.image.takenAt >= device.slideChangedAt,
        }
      : null,
  }
}
