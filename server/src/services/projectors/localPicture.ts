// Kiểu "Máy này": vẽ gì ở lớp trong OBS / khung Xem live, và cửa sổ máy chiếu của phần mềm hiện gì (Daniel chốt 29/12). Hàm thuần.
//   Nút               Máy chiếu, chưa mở OBS     Máy chiếu, đang mở OBS
//   Tắt               ảnh / video                slide gốc
//   Lời tự động       ảnh / video + lời          ảnh / video + lời
//   Cửa sổ nhỏ        ảnh / video + slide nhỏ    y hệt hình đang phát, kể cả camera (gương, obsMirror.ts)
//   Toàn màn hình     slide                      slide gốc; bật cửa sổ nhỏ của camera thì gương (30/12)
// "Slide gốc" của PowerPoint và FreeShow (đang mở) là cửa sổ của chính nó, phần mềm chỉ việc tránh ra; bài FreeShow tự chiếu thì phần mềm vẽ.
import type { LocalSettings, OverlayDisplay, ShowSlide } from '../../../../shared/protocol'
import { computeDisplay, type ProjectorDevice } from './projectorDisplay'

export interface LocalPictureDeps {
  settings: LocalSettings
  /** Chưa mở OBS. */
  alone: boolean
  device: ProjectorDevice | null
  /** Bài FreeShow phần mềm đang tự chiếu. */
  own: { slide: ShowSlide; key: string } | null
  /** Ảnh slide PowerPoint đang chiếu. */
  photo: string | null
  /** Slide của FreeShow (đang mở) đang chiếu, vẽ lại theo file bài hát. */
  copy: { slide: ShowSlide; key: string } | null
  now: number
}

/** null = không vẽ gì. Có OBS thì PowerPoint và FreeShow đang mở do OBS quay thẳng máy chiếu, chỉ vẽ lời. */
export function localDisplay({ settings, alone, device, own, photo, copy, now }: LocalPictureDeps): OverlayDisplay | null {
  const { mode, corner, size } = settings
  if (mode === 'off') return null
  if (mode === 'lyrics') return computeDisplay(device, { mode, corner, size }, now)
  const frame = { size: mode, corner, scale: size }
  if (own) return { kind: 'show', ...frame, ...own }
  if (!alone || !device?.online) return null
  if (device.app === 'powerpoint') return device.slide?.index && photo ? { kind: 'photo', ...frame, url: photo } : null
  return copy && { kind: 'show', ...frame, ...copy }
}

/** Slide FreeShow đang chiếu mà không thấy file (bài mới soạn chưa lưu, Kinh Thánh): chữ trắng giữa nền đen. */
export function plainSlide(text: string): ShowSlide {
  const lines = text.split(/\r?\n/).map((value) => ({ align: 'center' as const, text: [{ value, style: {} }] }))
  return { items: [{ style: { top: '60px', left: '60px', width: '1800px', height: '960px' }, align: 'center', auto: true, lines }], color: null, background: null }
}

export interface StagePlan {
  /** Hiện cửa sổ máy chiếu. */
  on: boolean
  /** Nằm trên cùng; false = nằm ngay dưới cửa sổ slide, thoát slide là thấy liền. */
  front: boolean
  /** Có ảnh / video đang chọn ở thẻ Xem live không. */
  picture: boolean
  display: OverlayDisplay | null
  /** Máy chiếu hiện y hệt hình đang phát của OBS, nằm trên mọi thứ (Daniel chốt 29/12). */
  mirror: boolean
}

export interface StageSituation extends LocalPictureDeps {
  /** Đang chọn được ảnh / video ở thẻ Xem live. */
  hasPicture: boolean
  /** Đang có cửa sổ slide PowerPoint / FreeShow trên máy chiếu. */
  slideShown: boolean
  /** OBS đang mở và làm gương được. */
  canMirror: boolean
  /** Cửa sổ nhỏ của camera đang đè lên slide toàn màn hình (cameraWindow.ts). */
  cameraWindow: boolean
}

const HIDDEN: StagePlan = { on: false, front: true, picture: false, display: null, mirror: false }

export function planStage(s: StageSituation): StagePlan {
  const { mode, corner, size } = s.settings
  const sameAsPreview = s.alone || mode === 'lyrics'
  if (!sameAsPreview) {
    if ((mode === 'window' || (mode === 'full' && s.cameraWindow)) && s.canMirror) return { ...HIDDEN, mirror: true }
    const full = { kind: 'show' as const, size: 'full' as const, corner, scale: size }
    return s.own ? { on: true, front: true, picture: false, display: { ...full, ...s.own }, mirror: false } : HIDDEN
  }
  // Toàn màn hình: slide thật nằm trên, ảnh / video chờ sẵn phía dưới.
  if (mode === 'full' && !s.own) return { on: s.hasPicture, front: !s.slideShown, picture: s.hasPicture, display: null, mirror: false }
  const display = localDisplay(s)
  return { on: s.hasPicture || display !== null || s.slideShown || s.own !== null, front: true, picture: s.hasPicture, display, mirror: false }
}
