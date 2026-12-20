// Lớp "Lời bài hát" trong OBS: 1 Browser Source mở trang /loi-bai-hat (nền trong suốt), có trong mọi cảnh.
// Lời nằm trong hình nên TV lẫn Facebook/YouTube đều thấy. Nút "Thêm vào OBS" gọi ensure(), bấm lại nhiều lần không sao.
import { z } from 'zod'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { obsErrorCode } from './obsClient'

export const LYRICS_INPUT_NAME = 'Lời bài hát (tự động)'
/** obs-websocket: không tìm thấy (vd cảnh chưa có nguồn này). */
const OBS_RESOURCE_NOT_FOUND = 600

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const videoSettingsSchema = z.object({ baseWidth: z.number(), baseHeight: z.number() })

export interface ObsOverlayDeps {
  /** Gửi lệnh tới OBS (obsService.request); OBS chưa nối thì ném ServiceError. */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** Địa chỉ trang lời bài hát, OBS mở trên chính máy chính: http://127.0.0.1/loi-bai-hat */
  url: string
  onChange?: () => void
}

export function createObsOverlay({ request, url, onChange = () => {} }: ObsOverlayDeps) {
  let inObs: boolean | null = null
  let refreshCount = 0

  function set(next: boolean | null): void {
    if (next === inObs) return
    inObs = next
    onChange()
  }

  async function hasInput(): Promise<boolean> {
    const list = inputListSchema.parse(await request('GetInputList'))
    return list.inputs.some((input) => input.inputName === LYRICS_INPUT_NAME)
  }

  async function inScene(sceneName: string): Promise<boolean> {
    try {
      await request('GetSceneItemId', { sceneName, sourceName: LYRICS_INPUT_NAME })
      return true
    } catch (error) {
      if (obsErrorCode(error) === OBS_RESOURCE_NOT_FOUND) return false
      throw error
    }
  }

  /** Tạo Browser Source ở cảnh đầu, rồi thêm nguồn đó vào các cảnh còn lại. */
  async function addToScenes(scenes: string[]): Promise<number> {
    const video = videoSettingsSchema.parse(await request('GetVideoSettings'))
    const inputSettings = { url, width: video.baseWidth, height: video.baseHeight, fps: 30, shutdown: false }
    let exists = await hasInput()
    let added = 0
    for (const sceneName of scenes) {
      if (!exists) {
        await request('CreateInput', {
          sceneName,
          inputName: LYRICS_INPUT_NAME,
          inputKind: 'browser_source',
          inputSettings,
          sceneItemEnabled: true,
        })
        exists = true
        added++
      } else if (!(await inScene(sceneName))) {
        await request('CreateSceneItem', { sceneName, sourceName: LYRICS_INPUT_NAME, sceneItemEnabled: true })
        added++
      }
    }
    // Đã có từ trước: cập nhật địa chỉ + kích thước (đổi cổng, đổi độ phân giải).
    await request('SetInputSettings', { inputName: LYRICS_INPUT_NAME, inputSettings })
    log.info(`Lớp trình chiếu trong OBS: thêm vào ${added} cảnh`)
    set(true)
    return added
  }

  return {
    /** null = chưa nối OBS. */
    inObs: (): boolean | null => inObs,

    /**
     * OBS vừa nối, hoặc danh sách cảnh vừa đổi: xem MỌI cảnh đã có lớp lời bài hát chưa (cảnh mới tạo/nhân bản thì chưa
     * có, Daniel gặp 20/12: slide không lên live mà không có cảnh báo). Có rồi thì sửa lại địa chỉ (phòng khi server đổi cổng).
     * Gọi dồn (nhiều cảnh đổi liền nhau) thì chỉ lấy kết quả lần gọi sau cùng.
     */
    async refresh(scenes: string[]): Promise<void> {
      const mine = ++refreshCount
      try {
        const exists = await hasInput()
        if (exists) await request('SetInputSettings', { inputName: LYRICS_INPUT_NAME, inputSettings: { url } })
        const missing: string[] = []
        if (exists) for (const sceneName of scenes) if (!(await inScene(sceneName))) missing.push(sceneName)
        if (mine !== refreshCount) return
        if (missing.length > 0) log.warn(`Cảnh chưa có lớp trình chiếu: ${missing.join(', ')}`)
        set(exists && missing.length === 0)
      } catch {
        if (mine === refreshCount) set(null)
      }
    },
    markDisconnected: (): void => set(null),

    /** Thêm lớp lời bài hát vào mọi cảnh (cảnh nào có rồi thì bỏ qua). Trả số cảnh vừa thêm. */
    async ensure(scenes: string[]): Promise<number> {
      if (scenes.length === 0) throw new ServiceError('conflict', 'OBS chưa có cảnh nào. Tạo cảnh trong OBS trước.')
      try {
        return await addToScenes(scenes)
      } catch (error) {
        if (error instanceof ServiceError) throw error
        log.warn(`OBS từ chối thêm lớp trình chiếu: ${error instanceof Error ? error.message : String(error)}`)
        throw new ServiceError('conflict', 'OBS không thêm được lớp trình chiếu. Thử lại sau vài giây.')
      }
    },
  }
}

export type ObsOverlay = ReturnType<typeof createObsOverlay>
