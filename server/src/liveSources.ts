// Nguồn hình của thẻ Xem live (tách khỏi liveServices.ts cho gọn, 29/12): danh sách nguồn trong cảnh, xoay / zoom, ảnh / video thêm vào, camera cắm
// vào máy. Các service này gọi nhau qua hàm nên thứ tự khai báo không quan trọng.
import { cameraWindowPlaceSchema, DEFAULT_CAMERA_WINDOW_PLACE, type ObsState } from '../../shared/protocol'
import { CAMERA_WINDOW_FILE, ROTATIONS_FILE } from './config'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { createLiveMedia, type LiveMediaDeps } from './liveMedia'
import { createCameraWindow, type CameraWindowDeps } from './services/cameraWindow'
import { createObsCameraWindow } from './services/obsCameraWindow'
import type { ObsService } from './services/obsService'
import { createObsSources } from './services/obsSources'
import { createSourceFade } from './services/sourceFade'
import { createSourceRotation, storedRotationsSchema, type SourceRotationDeps } from './services/sourceRotation'
import { createUsbCameras } from './services/usbCameras'

export interface LiveSourcesDeps extends Pick<LiveMediaDeps, 'lightOn' | 'lightHeight'> {
  obs: Pick<ObsService, 'request' | 'batch'>
  getObs: () => ObsState
  /** Kiểu chuyển hình chọn trong Cài đặt. */
  isFading: () => boolean
  rotatePhone: SourceRotationDeps['rotatePhone']
  onChange: () => void
  /** Đổi ảnh / video, tua, tạm dừng: máy chiếu (nếu đang hiện nó) đi theo. */
  onMediaChange: () => void
  /** Slide có đang phủ kín hình live không. */
  getCover: CameraWindowDeps['getCover']
}

export function createLiveSources({ obs, getObs, isFading, rotatePhone, onChange, onMediaChange, getCover, lightOn, lightHeight }: LiveSourcesDeps) {
  const { request, batch } = obs
  /** Cảnh đang phát; OBS chưa sẵn sàng = null. */
  const currentScene = () => (getObs().status === 'ready' ? getObs().currentScene : null)
  const isStreaming = () => getObs().streaming
  const sourceFade = createSourceFade({ request, batch })
  const obsSources = createObsSources({
    request,
    onChange: () => {
      cameraWindow.follow()
      onChange()
    },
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
    refresh: async (scene) => {
      await obsSources.refresh(scene)
      cameraWindow.follow()
    },
  })
  const screen = { currentScene, sources: obsSources.getState, show: obsSources.showName, leave: obsSources.leave, isStreaming }
  const { media, light, prepareLight, applyLight } = createLiveMedia({ request, lightOn, lightHeight, onRotated: sourceRotation.adopt, ...screen, onChange: onMediaChange })
  const usbCameras = createUsbCameras({ request, refresh: obsSources.refresh, ...screen })
  // Cửa sổ nhỏ của nguồn đang chiếu khi slide toàn màn hình (30/12); hiện / ẩn thì máy chiếu cũng đổi theo.
  const cameraWindow = createCameraWindow({
    layer: createObsCameraWindow(request),
    getCover,
    getSources: obsSources.getState,
    obsReady: () => getObs().status === 'ready',
    initial: readJsonFile(CAMERA_WINDOW_FILE, cameraWindowPlaceSchema, DEFAULT_CAMERA_WINDOW_PLACE),
    save: (place) => writeJsonFile(CAMERA_WINDOW_FILE, place),
    onChange: onMediaChange,
  })
  return { cameraWindow, obsSources, sourceRotation, media, light, prepareLight, applyLight, usbCameras, currentScene }
}
