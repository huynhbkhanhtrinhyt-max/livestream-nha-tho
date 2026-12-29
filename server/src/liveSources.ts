// Nguồn hình của thẻ Xem live (tách khỏi liveServices.ts cho gọn, 29/12): danh sách nguồn trong cảnh, xoay / zoom, ảnh / video thêm vào, camera cắm
// vào máy. Các service này gọi nhau qua hàm nên thứ tự khai báo không quan trọng.
import type { ObsState } from '../../shared/protocol'
import { ROTATIONS_FILE } from './config'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { createLiveMedia } from './liveMedia'
import type { ObsService } from './services/obsService'
import { createObsSources } from './services/obsSources'
import { createSourceFade } from './services/sourceFade'
import { createSourceRotation, storedRotationsSchema, type SourceRotationDeps } from './services/sourceRotation'
import { createUsbCameras } from './services/usbCameras'

export interface LiveSourcesDeps {
  obs: Pick<ObsService, 'request' | 'batch'>
  getObs: () => ObsState
  /** Kiểu chuyển hình chọn trong Cài đặt. */
  isFading: () => boolean
  rotatePhone: SourceRotationDeps['rotatePhone']
  onChange: () => void
  /** Đổi ảnh / video, tua, tạm dừng: máy chiếu (nếu đang hiện nó) đi theo. */
  onMediaChange: () => void
}

export function createLiveSources({ obs, getObs, isFading, rotatePhone, onChange, onMediaChange }: LiveSourcesDeps) {
  const { request, batch } = obs
  /** Cảnh đang phát; OBS chưa sẵn sàng = null. */
  const currentScene = () => (getObs().status === 'ready' ? getObs().currentScene : null)
  const isStreaming = () => getObs().streaming
  const sourceFade = createSourceFade({ request, batch })
  const obsSources = createObsSources({
    request,
    onChange,
    getFade: () => (isFading() ? sourceFade : null),
    getZoom: (scene, name, transform) => sourceRotation.zoomOf(scene, name, transform),
    beforeShow: async (name) => (await usbCameras.beforeShow(name)) ?? (await media.beforeShow(name)),
    getUsb: (name) => usbCameras.read(name),
  })
  const sourceRotation = createSourceRotation({
    request,
    batch,
    getSources: obsSources.getState,
    rotatePhone,
    initial: readJsonFile(ROTATIONS_FILE, storedRotationsSchema, {}),
    save: (stored) => writeJsonFile(ROTATIONS_FILE, stored),
    refresh: obsSources.refresh,
  })
  const screen = { currentScene, sources: obsSources.getState, show: obsSources.showName, leave: obsSources.leave, isStreaming }
  const { media, light } = createLiveMedia({ request, onRotated: sourceRotation.adopt, ...screen, onChange: onMediaChange })
  const usbCameras = createUsbCameras({ request, refresh: obsSources.refresh, ...screen })
  return { obsSources, sourceRotation, media, light, usbCameras, currentScene }
}
