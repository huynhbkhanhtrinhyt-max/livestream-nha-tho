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

/** 1 ống kính và giới hạn mà điện thoại cho trình duyệt dùng (đọc được mà không phải mở ống kính đó). */
export interface LensLimits {
  value: string
  label: string
  front: boolean
  maxRate: number | null
  maxWidth: number | null
  maxHeight: number | null
}

type DeviceWithLimits = Pick<MediaDeviceInfo, 'kind' | 'deviceId' | 'label'> & { getCapabilities?: () => MediaTrackCapabilities }

/**
 * Giới hạn của từng ống kính. Mỗi ống kính một khác: có máy camera chính chỉ cho phần mềm khác quay 30 hình/giây (Samsung giữ 60
 * cho app Camera của họ, Daniel gặp trên Galaxy Z Fold4 24/12). Trình duyệt không cho đọc trước thì trả danh sách rỗng.
 */
export function readLensLimits(devices: DeviceWithLimits[]): LensLimits[] {
  return devices
    .filter((d) => d.kind === 'videoinput' && d.deviceId && d.label && d.getCapabilities)
    .map((d) => {
      const limits = d.getCapabilities?.() ?? {}
      return {
        value: d.deviceId,
        label: d.label,
        front: FRONT.test(d.label),
        maxRate: limits.frameRate?.max ?? null,
        maxWidth: limits.width?.max ?? null,
        maxHeight: limits.height?.max ?? null,
      }
    })
}

/** Ống kính cùng phía (trước/sau) quay được từ `rate` hình/giây; đang chọn đích danh 1 ống kính thì chỉ xét ống kính cùng phía với nó. */
export function findFastLens(lenses: LensLimits[], choice: CameraChoice, rate: number): LensLimits | null {
  const front = choice === 'user' || lenses.some((lens) => lens.value === choice && lens.front)
  return lenses.find((lens) => lens.front === front && (lens.maxRate ?? 0) >= rate) ?? null
}

export function cameraConstraint(choice: CameraChoice): MediaTrackConstraints {
  return choice === 'environment' || choice === 'user' ? { facingMode: { ideal: choice } } : { deviceId: { exact: choice } }
}
