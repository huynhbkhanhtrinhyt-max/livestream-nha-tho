// Nguồn có tiếng do phần mềm thêm (video, điện thoại làm camera): mới thêm thì tắt tiếng (Daniel chốt 29/12), người vận hành bấm nút loa trên hàng
// nguồn mới có tiếng. Gọi ngay sau CreateInput, lúc nguồn còn đang ẩn nên không lọt tiếng nào.
import { log } from '../lib/log'

export async function muteNew(request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>, inputName: string): Promise<void> {
  try {
    await request('SetInputMute', { inputName, inputMuted: true })
  } catch (error) {
    log.warn(`OBS chưa tắt tiếng được "${inputName}": ${error instanceof Error ? error.message : String(error)}`)
  }
}
