// Nguồn OBS lấy hình màn hình máy chiếu (kiểu "Máy này", Daniel chốt 25/12): Display Capture (monitor_capture) nằm trong cảnh phụ
// "_HDMI hình (tự động)" như hình dây HDMI. Tên bắt đầu "_" nên không hiện trong danh sách nguồn. Danh sách màn hình cũng hỏi qua
// nguồn này: OBS trả "Tên: 1920x1080 @ 1920,0", màn hình chính của Windows luôn ở 0,0 (chữ "Primary" đổi theo ngôn ngữ).
import { z } from 'zod'
import type { LocalScreen } from '../../../shared/protocol'

export const SCREEN_INPUT = '_Màn hình máy chiếu (tự động)'
const INPUT_KIND = 'monitor_capture'

const inputsSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const settingsSchema = z.object({ inputSettings: z.object({ monitor_id: z.string().optional() }) })
const itemsSchema = z.object({ propertyItems: z.array(z.object({ itemName: z.string().nullable(), itemValue: z.unknown() })) })

type Request = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>

/** "LG FULL HD: 1920x1080 @ 1920,0" → tên cho người vận hành + có phải màn hình chính không. Dòng không có toạ độ thì bỏ. */
export function parseScreen(itemName: string, id: string): LocalScreen | null {
  const m = itemName.match(/^(.*?):?\s*(\d+)x(\d+)\s*@\s*(-?\d+)\s*,\s*(-?\d+)/)
  if (!m) return null
  const [, label, width, height, x, y] = m
  return { id, name: `${label.trim() || 'Màn hình'} (${width}×${height})`, primary: Number(x) === 0 && Number(y) === 0 }
}

/** Màn hình làm máy chiếu: cái đã chọn (nếu còn cắm), không thì màn hình đầu tiên không phải màn hình chính. */
export function pickScreen(screens: LocalScreen[], chosen: string | null): string | null {
  return (screens.find((s) => s.id === chosen) ?? screens.find((s) => !s.primary))?.id ?? null
}

export function createObsScreen(request: Request) {
  return {
    /** Tạo nguồn (đang ẩn) trong cảnh phụ nếu chưa có. */
    async ensure(sceneName: string): Promise<void> {
      const { inputs } = inputsSchema.parse(await request('GetInputList', { inputKind: INPUT_KIND }))
      if (inputs.some((input) => input.inputName === SCREEN_INPUT)) return
      const inputSettings = { capture_cursor: false }
      await request('CreateInput', { sceneName, inputName: SCREEN_INPUT, inputKind: INPUT_KIND, inputSettings, sceneItemEnabled: false })
    },
    /** Các màn hình đang cắm (nguồn phải có rồi). */
    async screens(): Promise<LocalScreen[]> {
      const data = await request('GetInputPropertiesListPropertyItems', { inputName: SCREEN_INPUT, propertyName: 'monitor_id' })
      return itemsSchema.parse(data).propertyItems.flatMap(({ itemName, itemValue }) => {
        const screen = typeof itemValue === 'string' && itemName ? parseScreen(itemName, itemValue) : null
        return screen ? [screen] : []
      })
    },
    /** Trỏ nguồn vào màn hình `id`; đang đúng rồi thì thôi (đặt lại làm hình chớp). */
    async use(id: string): Promise<void> {
      const { inputSettings } = settingsSchema.parse(await request('GetInputSettings', { inputName: SCREEN_INPUT }))
      if (inputSettings.monitor_id === id) return
      await request('SetInputSettings', { inputName: SCREEN_INPUT, inputSettings: { monitor_id: id }, overlay: true })
    },
  }
}

export type ObsScreen = ReturnType<typeof createObsScreen>
