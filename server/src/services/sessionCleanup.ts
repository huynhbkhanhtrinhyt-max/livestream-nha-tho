// Mỗi buổi live bắt đầu sạch (Daniel chốt 22/12). Tắt hệ thống live, và lần bật sau (phòng khi lúc tắt OBS đã đóng hoặc máy
// tắt ngang): xoá hẳn điện thoại làm camera (danh sách + link, do liveCameras giữ) và gỡ khỏi OBS các nguồn phần mềm tự thêm
// cho buổi live: "Điện thoại N (camera)", cảnh riêng kiểu cũ "Điện thoại N" (chỉ khi cảnh đó chỉ còn lớp tự động) và
// "Chrome cho live", ảnh / video đã thêm (file vẫn giữ trong data/media, 26/12). Không bao giờ ném lỗi: tắt/bật hệ thống không được kẹt vì OBS.
import { z } from 'zod'
import { LIVE_CHROME_SOURCE } from '../../../shared/protocol'
import { log } from '../lib/log'
import { isManagedSource } from './obsManaged'

/** cameraService đặt tên điện thoại "Điện thoại N"; nguồn của nó là cameraSourceName(tên) = "Điện thoại N (camera)". */
const PHONE_SOURCE = /^Điện thoại \d+ \(camera\)$/
/** Cảnh riêng của điện thoại do bản 18/12–21/12 tạo. */
const LEGACY_PHONE_SCENE = /^Điện thoại \d+$/
/** OBS treo thì thôi chờ, vẫn tắt/bật tiếp (lần bật sau gỡ nốt). */
export const CLEANUP_TIMEOUT_MS = 5_000

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const sceneListSchema = z.object({ scenes: z.array(z.object({ sceneName: z.string() })) })
const sceneItemsSchema = z.object({ sceneItems: z.array(z.object({ sourceName: z.string() })) })

export interface SessionCleanupDeps {
  /** obsService.request (OBS chưa nối thì ném lỗi). */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  obsReady: () => boolean
  /** Xoá hẳn danh sách điện thoại (liveCameras.forgetAll), trả số điện thoại đã xoá. */
  forgetCameras: () => number
  /** Tên nguồn của ảnh / video đã thêm (mediaService.names). */
  mediaNames?: () => string[]
  timeoutMs?: number
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createSessionCleanup({ request, obsReady, forgetCameras, mediaNames = () => [], timeoutMs = CLEANUP_TIMEOUT_MS }: SessionCleanupDeps) {
  /** Gỡ 1 thứ; OBS báo lỗi thì ghi log rồi gỡ tiếp thứ khác. */
  async function remove(type: 'RemoveInput' | 'RemoveScene', data: Record<string, string>, label: string, removed: string[]) {
    try {
      await request(type, data)
      removed.push(label)
    } catch (error) {
      log.warn(`OBS chưa gỡ được ${label}: ${message(error)}`)
    }
  }

  async function removeSources(): Promise<string[]> {
    const removed: string[] = []
    const { inputs } = inputListSchema.parse(await request('GetInputList'))
    const media = new Set(mediaNames())
    for (const { inputName } of inputs) {
      if (inputName === LIVE_CHROME_SOURCE || PHONE_SOURCE.test(inputName) || media.has(inputName)) await remove('RemoveInput', { inputName }, inputName, removed)
    }
    // Cảnh riêng kiểu cũ: chỉ gỡ khi trong đó không còn gì ngoài lớp tự động (người vận hành tự thêm gì vào thì giữ cảnh).
    const { scenes } = sceneListSchema.parse(await request('GetSceneList'))
    for (const { sceneName } of scenes) {
      if (!LEGACY_PHONE_SCENE.test(sceneName)) continue
      const { sceneItems } = sceneItemsSchema.parse(await request('GetSceneItemList', { sceneName }))
      if (sceneItems.every((item) => isManagedSource(item.sourceName))) await remove('RemoveScene', { sceneName }, `cảnh ${sceneName}`, removed)
    }
    return removed
  }

  /** Gỡ nguồn điện thoại / Chrome cho live trong OBS. OBS chưa nối thì thôi (lần bật sau gỡ). */
  async function cleanObs(): Promise<void> {
    if (!obsReady()) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs)
    })
    try {
      const removed = await Promise.race([removeSources(), timeout])
      if (removed === null) log.warn('OBS không trả lời: chưa gỡ hết nguồn điện thoại / Chrome cho live, lần bật sau sẽ gỡ')
      else if (removed.length > 0) log.info(`OBS: gỡ ${removed.join(', ')}`)
    } catch (error) {
      log.warn(`Chưa gỡ được nguồn điện thoại / Chrome cho live trong OBS: ${message(error)}`)
    } finally {
      clearTimeout(timer)
    }
  }

  return {
    /** Lần đầu nối OBS sau khi bật hệ thống: gỡ nguồn còn sót của buổi trước. */
    cleanObs,
    /** Tắt hệ thống live: xoá hẳn điện thoại (link cũ hết dùng) + gỡ nguồn trong OBS. */
    async endSession(): Promise<void> {
      const count = forgetCameras()
      if (count > 0) log.info(`Tắt hệ thống: xoá ${count} điện thoại làm camera (link cũ hết dùng)`)
      await cleanObs()
    },
  }
}

export type SessionCleanup = ReturnType<typeof createSessionCleanup>
