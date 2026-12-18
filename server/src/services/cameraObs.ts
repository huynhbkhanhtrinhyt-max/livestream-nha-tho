// Điện thoại làm camera trong OBS (Daniel chọn 18/12 "tự tạo cảnh riêng"): mỗi điện thoại có 1 cảnh tên
// "Điện thoại N" gồm Browser Source "Điện thoại N (camera)" mở trang /xem-camera/<path> (phát WHEP từ MediaMTX,
// trễ thấp, có tiếng nếu điện thoại gửi kèm) phủ kín khung, và lớp "Lời bài hát (tự động)" trên cùng.
// Không đụng cảnh có sẵn. Xoá điện thoại thì xoá cảnh + nguồn đó.
import { z } from 'zod'
import { log } from '../lib/log'
import { obsErrorCode } from './obsClient'
import { LYRICS_INPUT_NAME } from './obsOverlay'

const OBS_RESOURCE_NOT_FOUND = 600
const sceneListSchema = z.object({ scenes: z.array(z.object({ sceneName: z.string() })) })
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

export const cameraSourceName = (camera: CameraRef) => `${camera.name} (camera)`

export function createCameraObs({ request, viewUrl }: CameraObsDeps) {
  async function inScene(sceneName: string, sourceName: string): Promise<boolean> {
    try {
      await request('GetSceneItemId', { sceneName, sourceName })
      return true
    } catch (error) {
      if (obsErrorCode(error) === OBS_RESOURCE_NOT_FOUND) return false
      throw error
    }
  }

  /** Tạo (hoặc sửa lại) cảnh của 1 điện thoại. Gọi lại nhiều lần không sao. */
  async function ensure(camera: CameraRef): Promise<void> {
    const sceneName = camera.name
    const sourceName = cameraSourceName(camera)
    const { scenes } = sceneListSchema.parse(await request('GetSceneList'))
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
    if (!scenes.some((s) => s.sceneName === sceneName)) {
      await request('CreateScene', { sceneName })
      log.info(`OBS: tạo cảnh ${sceneName}`)
    }
    if (!inputs.some((i) => i.inputName === sourceName)) {
      await request('CreateInput', { sceneName, inputName: sourceName, inputKind: 'browser_source', inputSettings, sceneItemEnabled: true })
    } else {
      await request('SetInputSettings', { inputName: sourceName, inputSettings })
      if (!(await inScene(sceneName, sourceName))) await request('CreateSceneItem', { sceneName, sourceName, sceneItemEnabled: true })
    }
    // Lớp trình chiếu trên cùng (thêm sau cùng = nằm trên).
    const hasLyrics = inputs.some((i) => i.inputName === LYRICS_INPUT_NAME)
    if (hasLyrics && !(await inScene(sceneName, LYRICS_INPUT_NAME))) {
      await request('CreateSceneItem', { sceneName, sourceName: LYRICS_INPUT_NAME, sceneItemEnabled: true })
    }
  }

  return {
    ensure,
    /** OBS vừa nối: tạo lại cảnh cho mọi điện thoại (phòng khi người kỹ thuật lỡ xoá). */
    async ensureAll(cameras: CameraRef[]): Promise<void> {
      for (const camera of cameras) {
        try {
          await ensure(camera)
        } catch (error) {
          log.warn(`OBS chưa tạo được cảnh ${camera.name}: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
    },
    /** Xoá điện thoại: bỏ cảnh + nguồn của nó trong OBS (OBS chưa nối hoặc đã xoá tay thì thôi). */
    async remove(camera: CameraRef): Promise<void> {
      for (const [type, data] of [
        ['RemoveScene', { sceneName: camera.name }],
        ['RemoveInput', { inputName: cameraSourceName(camera) }],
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
