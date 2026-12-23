// Danh sách camera của điện thoại cho ô "Camera" (23/12): nhiều máy để ống kính góc siêu rộng / tele thành camera riêng, chọn
// đúng ống kính mới zoom xa nhất / gần nhất được.

/** 'environment' = camera sau máy tự chọn, 'user' = camera trước, còn lại là `deviceId` của 1 ống kính. */
export type CameraChoice = 'environment' | 'user' | (string & {})

export interface CameraOption {
  value: CameraChoice
  label: string
}

const DEFAULT_OPTIONS: CameraOption[] = [
  { value: 'environment', label: 'Camera sau' },
  { value: 'user', label: 'Camera trước' },
]
const FRONT = /front|user|trước/i

function lensName(label: string, order: number): string {
  if (/ultra|siêu rộng/i.test(label)) return 'Sau: góc siêu rộng'
  if (/tele/i.test(label)) return 'Sau: tele (gần)'
  return `Sau: ống kính ${order}`
}

/** Máy chỉ có 1 camera sau (hoặc trình duyệt chưa cho biết tên) thì vẫn 2 lựa chọn như trước. */
export function cameraOptions(devices: Array<Pick<MediaDeviceInfo, 'kind' | 'deviceId' | 'label'>>): CameraOption[] {
  const back = devices.filter((d) => d.kind === 'videoinput' && d.deviceId && d.label && !FRONT.test(d.label))
  if (back.length < 2) return DEFAULT_OPTIONS
  return [...DEFAULT_OPTIONS, ...back.map((d, i) => ({ value: d.deviceId, label: lensName(d.label, i + 1) }))]
}

export function cameraConstraint(choice: CameraChoice): MediaTrackConstraints {
  return choice === 'environment' || choice === 'user' ? { facingMode: { ideal: choice } } : { deviceId: { exact: choice } }
}
