// Phần mock của camera cắm vào máy (cùng chữ ký với usbCameraControls.ts): 1 camera đã có trong cảnh, 1 card thu chưa thêm.
import type { ObsSource } from '@shared/protocol'
import { MOCK_USB_DEVICES } from '@/mocks/sourcesMock'
import { addMockSource, removeMockSource, showMockSource } from './mockObsSources'
import { delay, getDashboard, update } from './mockStore'
import { ServiceError } from './types'
import type { UsbCameraControls } from './usbCameraControls'

const ADDED_ID = 40

const setSource = (id: number, change: Partial<ObsSource>) =>
  update((d) => ({ ...d, sources: { ...d.sources, items: d.sources.items.map((item) => (item.id === id ? { ...item, ...change } : item)) } }))
const find = (id: number) => {
  const item = getDashboard().sources.items.find((source) => source.id === id)
  if (!item?.usb) throw new ServiceError('Không thấy camera này trong cảnh đang phát.')
  return { ...item, usb: item.usb }
}
/** Đang chiếu mà tắt / gỡ: về nguồn khác, đang phát mà không còn gì thì từ chối (như server). */
function leave({ id, name, visible }: ObsSource): void {
  if (!visible) return
  const { sources, obs } = getDashboard()
  const other = sources.items.find((item) => item.id !== id)
  if (other) showMockSource(other.name)
  else if (obs.streaming) throw new ServiceError(`Đang phát mà cảnh này chỉ còn "${name}". Chiếu nguồn khác trước rồi tắt.`)
}

export const mockUsbCameras: UsbCameraControls = {
  async findUsbCameras() {
    await delay()
    const { items } = getDashboard().sources
    return MOCK_USB_DEVICES.map(({ id, name, source }) => ({ id, name, usedBy: items.find((item) => item.name === (source ?? name))?.name ?? null }))
  },
  async addUsbCamera(id) {
    await delay(900)
    const { sources, obs } = getDashboard()
    const device = MOCK_USB_DEVICES.find((entry) => entry.id === id)
    if (!device || !sources.scene) throw new ServiceError('Không thấy camera này nữa. Cắm lại dây rồi bấm Tìm lại.')
    addMockSource({ id: ADDED_ID, name: device.name, kind: 'camera', visible: false, rotation: 0, zoom: 100, usb: { off: false, added: true } })
    if (!obs.streaming) showMockSource(device.name)
    return { name: device.name, scene: sources.scene, shown: !obs.streaming }
  },
  async setCameraPower(id, on) {
    await delay(on ? 700 : 200)
    const item = find(id)
    if (!on) leave(item)
    setSource(id, { usb: { ...item.usb, off: !on } })
  },
  async removeUsbCamera(id) {
    await delay()
    const item = find(id)
    leave(item)
    removeMockSource(item.name)
  },
}
