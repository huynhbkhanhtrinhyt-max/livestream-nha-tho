// Người vận hành chỉnh từng điện thoại làm camera từ máy chính (Daniel chốt 24/12): giới hạn độ nét (điện thoại gửi 4K làm
// nghẽn wifi) và góc xoay. Kèm mức đang gửi do điện thoại tự báo. Chỉ giữ trong bộ nhớ: bật lại hệ thống là xoá hết điện thoại.
import type { CameraMode, CameraQuality, CameraReport, CameraView } from '../../../shared/protocol'

type ControlView = Pick<CameraView, 'mode' | 'qualities' | 'maxQuality' | 'rotation'>

const FRESH: ControlView = { mode: null, qualities: [], maxQuality: null, rotation: 0 }

export function createCameraControl({ onChange }: { onChange: () => void }) {
  const states = new Map<string, ControlView>()
  const get = (id: string): ControlView => states.get(id) ?? FRESH

  function patch(id: string, change: Partial<ControlView>): void {
    const next = { ...get(id), ...change }
    if (JSON.stringify(next) === JSON.stringify(get(id))) return
    states.set(id, next)
    onChange()
  }

  return {
    /** Thôi gửi hình thì không còn "đang gửi 4K" dù điện thoại chưa kịp báo. */
    view: (id: string, publishing: boolean): ControlView => ({ ...get(id), mode: publishing ? get(id).mode : null }),
    maxQuality: (id: string): CameraQuality | null => get(id).maxQuality,
    rotation: (id: string): number => get(id).rotation,
    report: (id: string, { mode, qualities }: CameraReport): void => patch(id, { mode: mode as CameraMode | null, qualities }),
    limit: (id: string, maxQuality: CameraQuality | null): void => patch(id, { maxQuality }),
    rotate: (id: string, rotation: number): void => patch(id, { rotation }),
    forget: (id: string): void => void states.delete(id),
    clear: (): void => states.clear(),
  }
}

export type CameraControl = ReturnType<typeof createCameraControl>
