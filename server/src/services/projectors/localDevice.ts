// Phần mềm trình chiếu mở ngay trên máy chính (kiểu "Máy này", Daniel chốt 25/12): PowerPoint do localPowerpoint đọc, FreeShow do
// freeshowService tự thấy ở 127.0.0.1. Cả hai cùng mở thì lấy cái đang chiếu.
import { pptId, type Device } from './projectorRegistry'

export const LOCAL_PPT_NAME = 'Máy chính'
export const LOCAL_PPT_ID = pptId(LOCAL_PPT_NAME)
export const LOCAL_FREESHOW_ID = 'freeshow:127.0.0.1'

/** Máy đang có slide trên màn hình. PowerPoint trước: cửa sổ trình chiếu của nó mở sau nên nằm trên cửa sổ FreeShow. */
export function pickLocalDevice(devices: ReadonlyMap<string, Device>): Device | null {
  const open = [LOCAL_PPT_ID, LOCAL_FREESHOW_ID].flatMap((id) => {
    const device = devices.get(id)
    return device?.online ? [device] : []
  })
  // FreeShow đang khoá Stage bằng mật khẩu: vẫn trả về để hiện câu nhắc cách mở.
  const locked = devices.get(LOCAL_FREESHOW_ID)
  return open.find(isProjecting) ?? open[0] ?? (locked?.problem ? locked : null)
}

export const isProjecting = (device: Device | null): boolean => Boolean(device?.online && device.slide?.index)
