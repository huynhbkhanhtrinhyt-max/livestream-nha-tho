// Xoay hình điện thoại trong khung OBS (trang /xem-camera): đứng hay nằm đều nằm gọn trong khung, nghiêng vài độ thì phóng to
// vừa đủ để không lộ góc đen. Hàm thuần để test được.
import { splitRotation, tiltScale } from '@shared/protocol'

export interface Size {
  width: number
  height: number
}

export interface RotatedLayout {
  /** Chỗ hình chiếm trong khung (canh giữa); phần thò ra ngoài thì cắt. */
  clip: Size
  /** Cỡ thẻ video trước khi xoay (canh giữa `clip`). */
  video: Size
}

/** null = chưa biết cỡ hình. */
export function rotatedLayout(frame: Size, video: Size, degrees: number): RotatedLayout | null {
  if (!frame.width || !frame.height || !video.width || !video.height) return null
  const { turned, tilt } = splitRotation(degrees)
  const shown = turned ? { width: video.height, height: video.width } : video
  const fit = Math.min(frame.width / shown.width, frame.height / shown.height)
  const zoom = fit * tiltScale(video.width, video.height, tilt)
  return {
    clip: { width: shown.width * fit, height: shown.height * fit },
    video: { width: video.width * zoom, height: video.height * zoom },
  }
}
