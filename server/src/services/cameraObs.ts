// Điện thoại làm camera trong OBS. Daniel chốt 22/12 (thay cho "tự tạo cảnh riêng" ngày 18/12): thêm điện thoại = thêm
// Browser Source "Điện thoại N (camera)" mở trang /xem-camera/<path> (phát WHEP từ MediaMTX, trễ thấp, có tiếng nếu
// điện thoại gửi kèm) vào CẢNH ĐANG PHÁT, phủ kín khung, ĐANG ẨN: người vận hành bấm nút nguồn đó trong "Nguồn trong
// cảnh" để chiếu. Lớp Lời bài hát / HDMI tự nằm trên (obsOverlay, obsHdmi xếp lại khi có nguồn mới).
// Cảnh "Điện thoại N" do bản cũ tạo vẫn giữ (có thể đang dùng), xoá điện thoại thì xoá luôn.
import { z } from 'zod'
import { cameraSourceName } from '../../../shared/protocol'
import { log } from '../lib/log'

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const videoSettingsSchema = z.object({ baseWidth: z.number(), baseHeight: z.number() })

export interface CameraRef {
  name: string
  path: string
}

export interface CameraObsDeps {
  /** obsService.request (OBS chưa nối thì ném lỗi). */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** Địa chỉ trang phát hình của 1 camera, OBS mở trên chính máy này: http://127.0.0.1/xem-camera/cam1 */
  viewUrl: (path: string) => string
}

/** `added` = vừa thêm vào cảnh · `updated` = đã có, chỉ cập nhật địa chỉ · `skipped` = chưa có và không có cảnh để thêm. */
export type CameraObsResult = 'added' | 'updated' | 'skipped'

export function createCameraObs({ request, viewUrl }: CameraObsDeps) {
  /** Thêm nguồn của 1 điện thoại vào `sceneName` (đang ẩn) nếu OBS chưa có; đã có thì chỉ cập nhật. Gọi lại nhiều lần không sao. */
  async function ensure(camera: CameraRef, sceneName: string | null): Promise<CameraObsResult> {
    const sourceName = cameraSourceName(camera.name)
    const { inputs } = inputListSchema.parse(await request('GetInputList'))
    const video = videoSettingsSchema.parse(await request('GetVideoSettings'))
    const inputSettings = {
      url: viewUrl(camera.path),
      width: video.baseWidth,
      height: video.baseHeight,
      fps: 30,
      // Tiếng của điện thoại (nếu có) đi vào bàn âm thanh OBS như 1 nguồn riêng.
      reroute_audio: true,
      shutdown: false,
    }
    if (inputs.some((i) => i.inputName === sourceName)) {
      await request('SetInputSettings', { inputName: sourceName, inputSettings })
      return 'updated'
    }
    if (!sceneName) return 'skipped'
    await request('CreateInput', { sceneName, inputName: sourceName, inputKind: 'browser_source', inputSettings, sceneItemEnabled: false })
    log.info(`OBS: thêm nguồn ${sourceName} (đang ẩn) vào cảnh ${sceneName}`)
    return 'added'
  }

  return {
    ensure,
    /** OBS vừa nối: điện thoại nào chưa có nguồn (người kỹ thuật lỡ xoá, hoặc thêm lúc OBS tắt) thì thêm vào cảnh đang phát. */
    async ensureAll(cameras: CameraRef[], sceneName: string | null): Promise<void> {
      for (const camera of cameras) {
        try {
          await ensure(camera, sceneName)
        } catch (error) {
          log.warn(`OBS chưa thêm được nguồn của ${camera.name}: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
    },
    /** Xoá điện thoại: bỏ nguồn của nó khỏi mọi cảnh, và cảnh riêng kiểu cũ nếu có (OBS chưa nối / đã xoá tay thì thôi). */
    async remove(camera: CameraRef): Promise<void> {
      for (const [type, data] of [
        ['RemoveInput', { inputName: cameraSourceName(camera.name) }],
        ['RemoveScene', { sceneName: camera.name }],
      ] as const) {
        try {
          await request(type, data)
        } catch {
          // Không có sẵn / OBS chưa nối: bỏ qua
        }
      }
    },
  }
}

export type CameraObs = ReturnType<typeof createCameraObs>
