// Camera cắm vào máy chính, USB hoặc card thu HDMI (29/12): phần của ControlService, tách riêng cho gọn (types.ts đã 200 dòng). Bản giả ở mockUsbCameras.ts.
import { usbAddedSchema, usbDevicesSchema, type UsbAdded, type UsbDevice } from '@shared/protocol'
import { act, fetchAs } from './controlApi'

export interface UsbCameraControls {
  /** Camera đang cắm vào máy chính (mất ~0,2 giây). */
  findUsbCameras(): Promise<UsbDevice[]>
  /** Thêm vào cảnh đang phát; chưa phát sóng thì chiếu luôn. Chờ tới khi có hình, có khi vài giây. */
  addUsbCamera(id: string): Promise<UsbAdded>
  /** `id`: nguồn trong cảnh. Tắt lúc đang chiếu thì chiếu lại nguồn trước. */
  setCameraPower(id: number, on: boolean): Promise<void>
  /** Chỉ gỡ được camera do phần mềm thêm. */
  removeUsbCamera(id: number): Promise<void>
}

const PATH = '/obs/cameras'

export const realUsbCameraControls: UsbCameraControls = {
  findUsbCameras: async () => (await fetchAs(usbDevicesSchema, 'GET', PATH)).devices,
  addUsbCamera: (id) => fetchAs(usbAddedSchema, 'POST', PATH, { id }),
  setCameraPower: (id, on) => act('PUT', `${PATH}/${id}/power`, { on }),
  removeUsbCamera: (id) => act('DELETE', `${PATH}/${id}`),
}
