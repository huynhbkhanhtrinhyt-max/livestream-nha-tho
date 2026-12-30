// Phần mock của cửa sổ nhỏ camera / video. Lúc nào hiện hàng nút: mocks/cameraWindowMock.ts.
import { delay, getDashboard, update } from './mockStore'
import { ServiceError, type ControlService } from './types'

export const mockCameraWindow: Pick<ControlService, 'setCameraWindow'> = {
  async setCameraWindow(patch) {
    await delay(150)
    const { cameraWindow, sources } = getDashboard()
    if (patch.on && !cameraWindow.available) throw new ServiceError('Slide chưa chiếu toàn màn hình nên chưa cần cửa sổ nhỏ.')
    if (patch.on && !sources.items.some((item) => item.visible)) throw new ServiceError('Chưa có hình nào đang chiếu. Bấm tên camera hoặc video ở dưới trước, rồi bấm Bật.')
    update((d) => ({ ...d, cameraWindow: { ...d.cameraWindow, ...patch } }))
  },
}
