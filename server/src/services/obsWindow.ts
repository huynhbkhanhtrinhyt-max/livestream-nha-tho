// Nguồn OBS quay cửa sổ đang trình chiếu (kiểu "Máy này" khi máy chỉ có 1 màn hình, Daniel chốt 26/12): Window Capture kiểu WGC, nằm trong
// cảnh phụ "_HDMI hình (tự động)" như hình màn hình máy chiếu. Đã đo với OBS 33.0.3: cửa sổ bị che hết thì hình, hiệu ứng, video trong
// slide vẫn chạy đều (PowerPoint 16, FreeShow 1.6.8); chỉ khi bị THU NHỎ mới mất hình, nên doc-powerpoint.ps1 giữ cho nó không bị thu nhỏ.
import { z } from 'zod'
import { METHOD_WGC } from './liveChrome'

export const WINDOW_INPUT = '_Cửa sổ trình chiếu (tự động)'
const INPUT_KIND = 'window_capture'
/** Phải đúng tiêu đề: không lấy nhầm cửa sổ soạn bài hoặc file PowerPoint khác đang chiếu. */
const PRIORITY_TITLE = 1

const inputsSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })

type Request = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>

export function createObsWindow(request: Request) {
  return {
    /** Tạo nguồn (đang ẩn) trong cảnh phụ nếu chưa có. */
    async ensure(sceneName: string): Promise<void> {
      const { inputs } = inputsSchema.parse(await request('GetInputList', { inputKind: INPUT_KIND }))
      if (inputs.some((input) => input.inputName === WINDOW_INPUT)) return
      const inputSettings = { method: METHOD_WGC, priority: PRIORITY_TITLE, cursor: false, client_area: true }
      await request('CreateInput', { sceneName, inputName: WINDOW_INPUT, inputKind: INPUT_KIND, inputSettings, sceneItemEnabled: false })
    },
    /**
     * Trỏ vào cửa sổ `window` ("tiêu đề:lớp:chương trình", man-hinh-chieu.ps1 ghép sẵn). Thoát rồi chiếu lại thì tiêu đề như cũ nhưng là cửa
     * sổ mới: vẫn đặt lại để OBS tìm ngay (0,3 giây), để OBS tự tìm thì chậm gấp đôi.
     */
    async use(window: string): Promise<void> {
      await request('SetInputSettings', { inputName: WINDOW_INPUT, inputSettings: { window }, overlay: true })
    },
  }
}

export type ObsWindow = ReturnType<typeof createObsWindow>
