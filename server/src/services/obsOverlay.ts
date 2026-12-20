// Lớp "Lời bài hát" trong OBS: 1 Browser Source mở trang /loi-bai-hat (nền trong suốt), có trong mọi cảnh, nằm TRÊN CÙNG.
// Lời nằm trong hình nên TV lẫn Facebook/YouTube đều thấy. Daniel chốt 20/12 "Tự thêm + giữ trên cùng" (laptop thiếu lớp
// mà khung "Thêm vào OBS" nằm khuất nên slide không lên live): OBS vừa nối hoặc có cảnh mới thì tự thêm; có nguồn mới
// hoặc đổi thứ tự nguồn trong cảnh thì tự đưa lớp lên trên cùng. Nút "Thêm vào OBS" chỉ hiện khi OBS từ chối.
import { z } from 'zod'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import { obsErrorCode, type ObsClient } from './obsClient'

export const LYRICS_INPUT_NAME = 'Lời bài hát (tự động)'
/** obs-websocket: không tìm thấy (vd cảnh chưa có nguồn này). */
const OBS_RESOURCE_NOT_FOUND = 600

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const videoSettingsSchema = z.object({ baseWidth: z.number(), baseHeight: z.number() })
const sceneItemsSchema = z.object({
  sceneItems: z.array(z.object({ sceneItemId: z.number(), sceneItemIndex: z.number(), sourceName: z.string() })),
})
const sceneEventSchema = z.object({ sceneName: z.string() })

export interface ObsOverlayDeps {
  /** Gửi lệnh tới OBS (obsService.request); OBS chưa nối thì ném ServiceError. */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** Địa chỉ trang lời bài hát, OBS mở trên chính máy chính: http://127.0.0.1/loi-bai-hat */
  url: string
  onChange?: () => void
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createObsOverlay({ request, url, onChange = () => {} }: ObsOverlayDeps) {
  let inObs: boolean | null = null
  let queue: Promise<unknown> = Promise.resolve()

  function set(next: boolean | null): void {
    if (next === inObs) return
    inObs = next
    onChange()
  }

  /** Chạy lần lượt (OBS vừa nối + cảnh đổi + sự kiện tới liền nhau): không tạo nguồn trùng. */
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task, task)
    queue = run.catch(() => {})
    return run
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

  /** Đưa lớp lên trên cùng cảnh (nguồn thêm sau nằm trên và che slide). Cảnh không có lớp thì thôi. */
  async function keepOnTop(sceneName: string): Promise<void> {
    const { sceneItems } = sceneItemsSchema.parse(await request('GetSceneItemList', { sceneName }))
    const lyrics = sceneItems.find((item) => item.sourceName === LYRICS_INPUT_NAME)
    const top = Math.max(...sceneItems.map((item) => item.sceneItemIndex))
    if (!lyrics || lyrics.sceneItemIndex >= top) return
    await request('SetSceneItemIndex', { sceneName, sceneItemId: lyrics.sceneItemId, sceneItemIndex: top })
    log.info(`Lớp trình chiếu: đưa lên trên cùng cảnh ${sceneName}`)
  }

  /** Tạo Browser Source ở cảnh đầu (nếu chưa có), thêm vào các cảnh còn thiếu, đưa lên trên cùng. Trả số cảnh vừa thêm. */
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
    for (const sceneName of scenes) await keepOnTop(sceneName)
    if (added > 0) log.info(`Lớp trình chiếu trong OBS: thêm vào ${added} cảnh`)
    return added
  }

  /** Kiểm mọi cảnh: thiếu thì tự thêm, bị che thì đưa lên trên. OBS từ chối thì false (hiện nút "Thêm vào OBS"). */
  async function check(scenes: string[]): Promise<void> {
    let exists: boolean
    try {
      exists = await hasInput()
    } catch {
      set(null) // OBS chưa nối
      return
    }
    if (scenes.length === 0) return set(exists)
    try {
      await addToScenes(scenes)
      set(true)
    } catch (error) {
      log.warn(`OBS từ chối thêm lớp trình chiếu: ${message(error)}`)
      set(false)
    }
  }

  return {
    /** null = chưa nối OBS. */
    inObs: (): boolean | null => inObs,

    /** OBS vừa nối, hoặc danh sách cảnh vừa đổi: tự thêm lớp vào cảnh còn thiếu và đưa lên trên cùng. */
    refresh: (scenes: string[]): Promise<void> => serial(() => check(scenes)),
    markDisconnected: (): void => set(null),

    /** Gắn sự kiện vào client OBS vừa tạo: có nguồn mới / đổi thứ tự nguồn trong cảnh thì đưa lớp lên trên cùng. */
    attach(client: ObsClient): void {
      for (const event of ['SceneItemCreated', 'SceneItemListReindexed']) {
        client.on(event, (data) => {
          const parsed = sceneEventSchema.safeParse(data)
          if (!parsed.success) return
          void serial(() => keepOnTop(parsed.data.sceneName)).catch((error: unknown) =>
            log.warn(`Không đưa được lớp trình chiếu lên trên cảnh ${parsed.data.sceneName}: ${message(error)}`),
          )
        })
      }
    },

    /** Nút "Thêm vào OBS" (chỉ hiện khi tự thêm bị từ chối). Bấm lại nhiều lần không sao. Trả số cảnh vừa thêm. */
    async ensure(scenes: string[]): Promise<number> {
      if (scenes.length === 0) throw new ServiceError('conflict', 'OBS chưa có cảnh nào. Tạo cảnh trong OBS trước.')
      try {
        const added = await serial(() => addToScenes(scenes))
        set(true)
        return added
      } catch (error) {
        if (error instanceof ServiceError) throw error
        log.warn(`OBS từ chối thêm lớp trình chiếu: ${message(error)}`)
        throw new ServiceError('conflict', 'OBS không thêm được lớp trình chiếu. Thử lại sau vài giây.')
      }
    },
  }
}

export type ObsOverlay = ReturnType<typeof createObsOverlay>
