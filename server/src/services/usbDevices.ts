// Hỏi OBS về camera cắm vào máy (tách khỏi usbCameras.ts cho gọn, 29/12): danh sách camera, độ nét, nguồn nào đang dùng camera nào, có hình chưa. Danh sách chỉ
// hỏi được qua 1 nguồn camera, nên dựng 1 nguồn tạm (không bật camera nào) rồi gỡ ngay, ~0,1 giây; không hỏi trên camera đang lên sóng.
import { z } from 'zod'
import type { UsbCamera } from '../../../shared/protocol'

export type ObsRequest = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>

export const CAMERA_KIND = 'dshow_input'
const PROBE = '_Tìm camera'
/** Ghi vào cài đặt của nguồn trong OBS: camera do phần mềm thêm, còn nhớ cả khi OBS mở lại. */
export const ADDED_MARK = 'live_nha_tho'
const [MAX_WIDTH, MAX_HEIGHT] = [1920, 1080]

const inputsSchema = z.object({ inputs: z.array(z.object({ inputName: z.string(), inputKind: z.string() })) })
const settingsSchema = z.object({ inputKind: z.string(), inputSettings: z.looseObject({ active: z.boolean().optional(), video_device_id: z.string().optional(), [ADDED_MARK]: z.boolean().optional() }) })
const itemsSchema = z.object({ propertyItems: z.array(z.object({ itemName: z.string(), itemEnabled: z.boolean(), itemValue: z.unknown() })) })
export const createdSchema = z.object({ sceneItemId: z.number() })
const sizeSchema = z.object({ sceneItemTransform: z.object({ sourceWidth: z.number() }) })

/** Cỡ hình lớn nhất mà không quá 1080p: TV chỉ nhận 1080p, camera chạy cao hơn chỉ nặng máy (như obsCameras). */
export function bestResolution(sizes: string[]): string | undefined {
  const area = (size: string) => size.split('x').map(Number).reduce((a, b) => a * b, 1)
  const fits = (size: string) => {
    const [width, height] = size.split('x').map(Number)
    return width > 0 && height > 0 && width <= MAX_WIDTH && height <= MAX_HEIGHT
  }
  return sizes.filter(fits).sort((a, b) => area(b) - area(a))[0]
}

export function createUsbDevices(request: ObsRequest, now: () => number) {
  const inputs = async () => inputsSchema.parse(await request('GetInputList')).inputs
  const settingsOf = async (inputName: string) => settingsSchema.parse(await request('GetInputSettings', { inputName }))
  const listOf = async (inputName: string, propertyName: string) =>
    itemsSchema.parse(await request('GetInputPropertiesListPropertyItems', { inputName, propertyName })).propertyItems.filter((item) => item.itemEnabled && item.itemValue !== '')

  return {
    /** Mọi camera đang cắm, dùng cảnh `sceneName` để đặt nguồn tạm (đang ẩn). */
    async list(sceneName: string): Promise<Array<{ id: string; name: string }>> {
      for (const { inputName } of await inputs()) if (inputName.startsWith(PROBE)) await request('RemoveInput', { inputName })
      // OBS gỡ nguồn xong vẫn giữ tên thêm một lúc: mỗi lần tìm 1 tên khác, không thì báo trùng tên (gặp 29/12).
      const probe = `${PROBE} ${now().toString(36)}`
      await request('CreateInput', { sceneName, inputName: probe, inputKind: CAMERA_KIND, inputSettings: { active: false }, sceneItemEnabled: false })
      try {
        return (await listOf(probe, 'video_device_id')).map(({ itemName, itemValue }) => ({ id: String(itemValue), name: itemName }))
      } finally {
        await request('RemoveInput', { inputName: probe })
      }
    },
    resolution: async (inputName: string): Promise<string | undefined> => bestResolution((await listOf(inputName, 'resolution').catch(() => [])).map((item) => String(item.itemValue))),

    /** Nguồn này là camera cắm vào máy thì đang tắt hay bật; không phải thì undefined. */
    async read(name: string): Promise<UsbCamera | undefined> {
      try {
        const { inputKind, inputSettings } = await settingsOf(name)
        return inputKind === CAMERA_KIND ? { off: inputSettings.active === false, added: inputSettings[ADDED_MARK] === true } : undefined
      } catch {
        return undefined
      }
    },
    /** Tên các nguồn trong OBS đang dùng camera này. */
    async namesUsing(deviceId: string): Promise<string[]> {
      const cameras = (await inputs()).filter((input) => input.inputKind === CAMERA_KIND)
      const used = await Promise.all(cameras.map(async ({ inputName }) => ((await settingsOf(inputName)).inputSettings.video_device_id === deviceId ? inputName : null)))
      return used.filter((name) => name !== null)
    },
    async freeName(wanted: string): Promise<string> {
      const taken = new Set((await inputs()).map((input) => input.inputName))
      // Tên bắt đầu bằng "_" là nguồn của phần mềm, bị ẩn khỏi danh sách.
      const base = wanted.replace(/^[_\s]+/, '').trim() || 'Camera'
      for (let n = 1; ; n++) {
        const name = n === 1 ? base : `${base} (${n})`
        if (!taken.has(name)) return name
      }
    },
    async hasPicture(sceneName: string, sourceName: string): Promise<boolean> {
      const { sceneItemId } = createdSchema.parse(await request('GetSceneItemId', { sceneName, sourceName }))
      return sizeSchema.parse(await request('GetSceneItemTransform', { sceneName, sceneItemId })).sceneItemTransform.sourceWidth > 0
    },
  }
}
