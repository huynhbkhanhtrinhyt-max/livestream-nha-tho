// Camera cắm vào máy chính, USB hoặc card thu HDMI (Daniel chốt 29/12): tìm, thêm vào cảnh đang phát, bật / tắt, gỡ, không phải vào OBS. Đã thử với
// OBS 33.0.3: nút "Deactivate" của nguồn camera tên là `activate`, trạng thái nằm ở cài đặt `active` (không có = đang bật); bật lại có hình sau ~0,4 giây.
import type { ObsSource, ObsSources, UsbAdded, UsbCamera, UsbDevice } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { muteNew } from './sourceMute'
import { frameSizeSchema, fullFrame } from './sourceTransform'
import { ADDED_MARK, CAMERA_KIND, createdSchema, createUsbDevices, type ObsRequest } from './usbDevices'

/** Camera mở lên mất 0,4 tới 2 giây; quá chừng này chưa có hình thì thử lại cách khác, rồi mới báo lỗi. */
export const PICTURE_MS = 5_000
const CHECK_MS = 100
/** Vừa tắt xong, Windows cần một chút mới nhả camera ra. */
const RELEASE_MS = 500

export interface UsbCamerasDeps {
  request: ObsRequest
  /** Cảnh đang phát; OBS chưa sẵn sàng = null. */
  currentScene: () => string | null
  sources: () => ObsSources
  /** obsSources: chiếu nguồn này · sắp thôi chiếu nó thì hiện lại nguồn trước (false = cảnh không còn gì khác) · đọc lại danh sách. */
  show: (name: string) => Promise<unknown>
  leave: (name: string) => Promise<boolean>
  refresh: (sceneName: string | null) => Promise<void>
  isStreaming: () => boolean
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

export function createUsbCameras(deps: UsbCamerasDeps) {
  const { request, currentScene, sources, show, leave, refresh, isStreaming, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), now = Date.now } = deps
  let queue: Promise<unknown> = Promise.resolve()
  /** Bấm liên tiếp thì làm lần lượt: 2 lần bật / tắt chồng nhau là lệch trạng thái. */
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task, task)
    queue = run.catch(() => {})
    return run
  }

  const usb = createUsbDevices(request, now)
  const change = (inputName: string, inputSettings: Record<string, unknown>) => request('SetInputSettings', { inputName, inputSettings, overlay: true })

  function sceneNow(): string {
    const scene = currentScene()
    if (!scene) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng. Mở OBS rồi bấm lại.')
    return scene
  }
  function itemOf(id: number): ObsSource & { usb: UsbCamera } {
    const item = sources().items.find((source) => source.id === id)
    if (!item?.usb) throw new ServiceError('bad-request', 'Không thấy camera này trong cảnh đang phát. Bấm F5 (điện thoại: kéo màn hình xuống) rồi thử lại.')
    return { ...item, usb: item.usb }
  }

  async function untilPicture(name: string): Promise<boolean> {
    for (let waited = 0; waited < PICTURE_MS; waited += CHECK_MS) {
      const scene = currentScene()
      if (scene && (await usb.hasPicture(scene, name).catch(() => false))) return true
      await sleep(CHECK_MS)
    }
    return false
  }

  /** Nút của OBS chỉ biết "đổi ngược lại", nên xem đang thế nào trước rồi mới bấm. */
  async function press(name: string, on: boolean): Promise<void> {
    const camera = await usb.read(name)
    if (camera && camera.off === on) await request('PressInputPropertiesButton', { inputName: name, propertyName: 'activate' })
  }

  const inScene = (names: string[]) => names.find((name) => sources().items.some((item) => item.name === name)) ?? null

  /** Thêm nguồn (đang ẩn, tắt tiếng), chọn độ nét, bật lên rồi chờ có hình. Không lên hình được thì gỡ và báo. */
  async function create(sceneName: string, device: { id: string; name: string }): Promise<string> {
    const inputName = await usb.freeName(device.name)
    await request('CreateInput', { sceneName, inputName, inputKind: CAMERA_KIND, inputSettings: { active: false, video_device_id: device.id, res_type: 1, [ADDED_MARK]: true }, sceneItemEnabled: false })
    try {
      await muteNew(request, inputName)
      const resolution = await usb.resolution(inputName)
      await change(inputName, resolution ? { resolution } : { res_type: 0 })
      await press(inputName, true)
      if (!(await untilPicture(inputName)) && resolution) {
        await change(inputName, { res_type: 0 })
        if (await untilPicture(inputName)) return inputName
      } else if (await usb.hasPicture(sceneName, inputName)) return inputName
      throw new ServiceError('conflict', `"${device.name}" không lên hình. Tắt phần mềm khác đang dùng camera này (Zoom, Zalo…) hoặc rút ra cắm lại, rồi thêm lại.`)
    } catch (error) {
      await request('RemoveInput', { inputName }).catch(() => {})
      throw error
    }
  }

  async function fit(sceneName: string, name: string): Promise<void> {
    const { sceneItemId } = createdSchema.parse(await request('GetSceneItemId', { sceneName, sourceName: name }))
    const { positionX, positionY, alignment, boundsType, boundsAlignment, boundsWidth, boundsHeight } = fullFrame(frameSizeSchema.parse(await request('GetVideoSettings')))
    await request('SetSceneItemTransform', { sceneName, sceneItemId, sceneItemTransform: { positionX, positionY, alignment, boundsType, boundsAlignment, boundsWidth, boundsHeight } })
  }

  /** Sắp tắt hoặc gỡ mà đang chiếu: chiếu lại nguồn trước. Đang phát mà không còn gì khác thì từ chối, không để TV đen. */
  async function giveUpScreen({ name, visible }: ObsSource, doing: string): Promise<boolean> {
    if (!visible || (await leave(name))) return visible
    if (isStreaming()) throw new ServiceError('conflict', `Đang phát mà cảnh này chỉ còn "${name}". Chiếu nguồn khác trước rồi ${doing}.`)
    return false
  }

  return {
    read: usb.read,
    /** GET /api/obs/cameras */
    devices: (): Promise<UsbDevice[]> => serial(async () => Promise.all((await usb.list(sceneNow())).map(async (device) => ({ ...device, usedBy: inScene(await usb.namesUsing(device.id)) })))),

    /** POST /api/obs/cameras: thêm xong chiếu luôn khi chưa phát sóng, như ảnh / video. */
    async add(id: string): Promise<UsbAdded> {
      const { name, scene } = await serial(async () => {
        const scene = sceneNow()
        const device = (await usb.list(sceneNow())).find((entry) => entry.id === id)
        if (!device) throw new ServiceError('conflict', 'Không thấy camera này nữa. Cắm lại dây rồi bấm Tìm lại.')
        const names = await usb.namesUsing(id)
        const already = inScene(names)
        if (already) throw new ServiceError('conflict', `Camera này đã có trong cảnh: "${already}".`)
        // Có ở cảnh khác thì dùng chung nguồn đó: Windows không cho 2 nguồn mở cùng 1 camera.
        const name = names[0] ?? (await create(scene, device))
        if (names[0]) await request('CreateSceneItem', { sceneName: scene, sourceName: name, sceneItemEnabled: false })
        await fit(scene, name)
        log.info(`OBS: thêm camera "${name}" (đang ẩn) vào cảnh ${scene}`)
        await refresh(scene)
        return { name, scene }
      })
      if (isStreaming()) return { name, scene, shown: false }
      await show(name)
      return { name, scene, shown: true }
    },

    /** PUT /api/obs/cameras/:id/power. Tắt lúc đang chiếu thì về nguồn trước; bật lại không tự chiếu. */
    async power(id: number, on: boolean): Promise<void> {
      const item = itemOf(id)
      const replaced = on ? false : await giveUpScreen(item, 'tắt')
      await serial(async () => {
        const sceneName = sceneNow()
        if (replaced) await request('SetSceneItemEnabled', { sceneName, sceneItemId: id, sceneItemEnabled: false })
        await press(item.name, on)
        log.info(`Camera "${item.name}": ${on ? 'bật' : 'tắt'}`)
        let ready = !on || (await untilPicture(item.name))
        if (!ready) {
          // Phần mềm khác vừa nhả camera: tắt rồi bật lại 1 lần nữa là lên hình.
          await press(item.name, false)
          await sleep(RELEASE_MS)
          await press(item.name, true)
          ready = await untilPicture(item.name)
        }
        await refresh(sceneName)
        if (!ready) throw new ServiceError('conflict', `"${item.name}" đã bật mà chưa có hình. Xem lại dây cắm, hoặc tắt phần mềm khác đang dùng camera này.`)
      })
    },

    /** DELETE /api/obs/cameras/:id: chỉ camera do phần mềm thêm. */
    async remove(id: number): Promise<void> {
      const item = itemOf(id)
      if (!item.usb.added) throw new ServiceError('conflict', 'Camera này thêm tay trong OBS nên chỉ gỡ được trong OBS. Ở đây bấm nút tắt là được.')
      await giveUpScreen(item, 'gỡ')
      await serial(async () => {
        await request('RemoveInput', { inputName: item.name })
        log.info(`OBS: gỡ camera "${item.name}"`)
      })
    },

    /** obsSources sắp chiếu nguồn này: camera đang tắt thì bật lên, trả hàm chờ có hình để nguồn cũ chỉ bị ẩn sau đó. */
    async beforeShow(name: string): Promise<(() => Promise<void>) | null> {
      if (!sources().items.find((item) => item.name === name)?.usb?.off) return null
      await press(name, true)
      return async () => void (await untilPicture(name))
    },
  }
}

export type UsbCameras = ReturnType<typeof createUsbCameras>
