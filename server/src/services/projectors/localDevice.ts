// Phần mềm trình chiếu mở ngay trên máy chính (kiểu "Máy này", Daniel chốt 25/12): PowerPoint do localPowerpoint đọc, FreeShow do
// freeshowService tự thấy ở 127.0.0.1. Cả hai cùng mở thì theo cái đang NẰM TRÊN màn hình máy chiếu (Daniel yêu cầu 25/12: "máy tính
// đang chiếu thế nào thì lên hình giống như vậy"). Đừng đoán theo phần mềm: cửa sổ chiếu của FreeShow mặc định luôn nằm trên PowerPoint.
import type { ProjectorApp } from '../../../../shared/protocol'
import { FREESHOW_PREFIX, OWN_HOST, pptId, type Device } from './projectorRegistry'

export const LOCAL_PPT_NAME = 'Máy chính'
export const LOCAL_PPT_ID = pptId(LOCAL_PPT_NAME)
export const LOCAL_FREESHOW_ID = 'freeshow:127.0.0.1'
/** Bài FreeShow phần mềm tự chiếu (29/12): đang chiếu thì cửa sổ của phần mềm luôn nằm trên cùng. */
export const LOCAL_OWN_ID = `${FREESHOW_PREFIX}${OWN_HOST}`

/** Cửa sổ trình chiếu trên cùng ở màn hình máy chiếu; null = không có cửa sổ nào; undefined = chưa hỏi được Windows. */
export type FrontApp = ProjectorApp | null | undefined

/** Máy đang có hình trên máy chiếu. Không có / chưa biết cửa sổ nào nằm trên thì lấy cái đang chiếu, PowerPoint trước. */
export function pickLocalDevice(devices: ReadonlyMap<string, Device>, front?: FrontApp): Device | null {
  const own = devices.get(LOCAL_OWN_ID)
  if (own) return own
  const ppt = devices.get(LOCAL_PPT_ID)
  // FreeShow đang khoá Stage bằng mật khẩu (`problem`): vẫn trả về để hiện câu nhắc cách mở.
  const freeshow = devices.get(LOCAL_FREESHOW_ID)
  if (front === 'powerpoint' && ppt?.online) return ppt
  if (front === 'freeshow' && (freeshow?.online || freeshow?.problem)) return freeshow
  const open = [ppt, freeshow].filter((device) => device?.online) as Device[]
  return open.find(isProjecting) ?? open[0] ?? (freeshow?.problem ? freeshow : null)
}

/** Đang có gì trên cửa sổ chiếu: slide, hoặc FreeShow chỉ có hình / video nền. */
export const isProjecting = (device: Device | null): boolean => Boolean(device?.online && (device.slide?.index || device.showing))
