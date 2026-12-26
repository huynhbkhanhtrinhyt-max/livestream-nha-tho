// Lớp hình HDMI trong OBS (Daniel chốt 21/12). Phần mềm tự dựng 1 cảnh phụ (tên bắt đầu "_" nên không hiện trên nút chọn
// cảnh, không nằm trong danh sách nguồn) rồi đặt vào mọi cảnh, ngay dưới lớp "Lời bài hát (tự động)": nguồn HDMI ở góc
// (Cửa sổ nhỏ) hoặc phủ kín (Toàn màn hình); bộ lọc Xoá nền xanh trên cảnh này. Lời tự động thì cảnh phụ để trống.
// Bật/tắt, vị trí, bộ lọc đều đổi bên trong cảnh phụ, nên cảnh của người vận hành chỉ cần chứa sẵn 1 lớp này.
// Lớp / cảnh phụ bị xoá trong OBS giữa buổi thì báo `onRemoved` để dựng lại (obsHdmiWatch, 22/12).
// Dải lời "lọc chữ trắng" (3 cảnh phụ tới 22/12) đã bỏ 23/12 vì lộ nền trình chiếu: OBS còn 2 cảnh cũ thì tự gỡ.
import { z } from 'zod'
import { log } from '../lib/log'
import { boxTransform, type Box } from './hdmiLayout'
import { obsErrorCode, type ObsClient } from './obsClient'
import { removeHdmiLayers } from './obsHdmiRemove'
import { createRemovalWatch } from './obsHdmiWatch'
import { LYRICS_INPUT_NAME } from './obsOverlay'
import { pinToCanvas } from './obsPin'
import { SCREEN_INPUT } from './obsScreen'
import { WINDOW_INPUT } from './obsWindow'

export const HDMI_PICTURE_SCENE = '_HDMI hình (tự động)'
/** Của dải "lọc chữ trắng" bản cũ, chỉ để gỡ (cảnh chứa cảnh khác trước). */
export const OLD_BAND = { scenes: ['_HDMI dải lời (tự động)', '_HDMI lọc chữ (tự động)'], inputs: ['_HDMI nền dải lời (tự động)'] }
const HDMI_SCENES = [...OLD_BAND.scenes, HDMI_PICTURE_SCENE]
const CHROMA_FILTER = 'Xoá nền xanh (tự động)'
const OBS_RESOURCE_NOT_FOUND = 600

export interface HdmiPlan {
  /** Nguồn OBS là hình HDMI; null = chưa chọn. */
  inputName: string | null
  /** Khung hình HDMI (Cửa sổ nhỏ / Toàn màn hình); null = ẩn. */
  picture: Box | null
  chroma: boolean
  /**
   * Kiểu "Máy này" (25/12): dựng nguồn trong cảnh phụ, chỉ hiện khi đang trình chiếu. Dựng xong mới biết lấy nguồn nào (`inputName`): màn hình
   * máy chiếu, hoặc cửa sổ đang chiếu khi máy chỉ có 1 màn hình (26/12). `keep`: nguồn giữ lại (đang ẩn) để hỏi OBS danh sách màn hình.
   */
  screen?: { prepare: (sceneName: string) => Promise<void>; visible: () => boolean; inputName: () => string; keep: string[] }
}

const sceneListSchema = z.object({ scenes: z.array(z.object({ sceneName: z.string() })) })
const itemsSchema = z.object({
  sceneItems: z.array(z.object({ sceneItemId: z.number(), sceneItemIndex: z.number(), sourceName: z.string() })),
})
const createdSchema = z.object({ sceneItemId: z.number() })
const videoSchema = z.object({ baseWidth: z.number(), baseHeight: z.number() })
const filterSchema = z.object({ filterEnabled: z.boolean() })
const sceneEventSchema = z.object({ sceneName: z.string() })

type Request = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createObsHdmi({ request, onRemoved = () => {} }: { request: Request; onRemoved?: () => void }) {
  let queue: Promise<unknown> = Promise.resolve()
  /** Cảnh của người vận hành đã có lớp HDMI (có nguồn mới / đổi thứ tự thì xếp lại). */
  const placed = new Set<string>()
  const removals = createRemovalWatch(new Set([HDMI_PICTURE_SCENE]), onRemoved)

  function serial<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task, task)
    queue = run.catch(() => {})
    return run
  }

  const items = async (sceneName: string) => itemsSchema.parse(await request('GetSceneItemList', { sceneName })).sceneItems
  const create = async (sceneName: string, sourceName: string, sceneItemEnabled: boolean) =>
    createdSchema.parse(await request('CreateSceneItem', { sceneName, sourceName, sceneItemEnabled })).sceneItemId

  async function sceneNames(): Promise<Set<string>> {
    return new Set(sceneListSchema.parse(await request('GetSceneList')).scenes.map((scene) => scene.sceneName))
  }

  /** Cảnh phụ chỉ chứa đúng `sourceName` (đổi nguồn HDMI thì bỏ nguồn cũ), nguồn trong `keep` thì ẩn đi. Trả sceneItemId; null = không có nguồn. */
  async function only(sceneName: string, sourceName: string | null, keep: string[] = []): Promise<number | null> {
    let id: number | null = null
    for (const item of await items(sceneName)) {
      if (item.sourceName === sourceName && id === null) id = item.sceneItemId
      else if (keep.includes(item.sourceName)) await request('SetSceneItemEnabled', { sceneName, sceneItemId: item.sceneItemId, sceneItemEnabled: false })
      else await request('RemoveSceneItem', { sceneName, sceneItemId: item.sceneItemId })
    }
    return sourceName && id === null ? create(sceneName, sourceName, false) : id
  }

  async function ensureItem(sceneName: string, sourceName: string): Promise<void> {
    if (!(await items(sceneName)).some((item) => item.sourceName === sourceName)) await create(sceneName, sourceName, true)
  }

  async function setItem(sceneName: string, sceneItemId: number, transform: Record<string, unknown>, enabled: boolean) {
    await request('SetSceneItemTransform', { sceneName, sceneItemId, sceneItemTransform: transform })
    await request('SetSceneItemEnabled', { sceneName, sceneItemId, sceneItemEnabled: enabled })
  }

  async function ensureFilter(sourceName: string, filterName: string, filterKind: string, settings: object, enabled: boolean) {
    let current: boolean | null = null
    try {
      current = filterSchema.parse(await request('GetSourceFilter', { sourceName, filterName })).filterEnabled
    } catch (error) {
      if (obsErrorCode(error) !== OBS_RESOURCE_NOT_FOUND) throw error
      await request('CreateSourceFilter', { sourceName, filterName, filterKind, filterSettings: settings })
    }
    if (current !== enabled) await request('SetSourceFilterEnabled', { sourceName, filterName, filterEnabled: enabled })
  }

  /** Cảnh của người vận hành: thứ tự trên cùng là [hình HDMI, Lời bài hát] (Lời bài hát trên cùng). */
  async function place(sceneName: string): Promise<void> {
    const list = await items(sceneName)
    const wanted = [HDMI_PICTURE_SCENE, LYRICS_INPUT_NAME]
      .map((name) => list.find((item) => item.sourceName === name))
      .filter((item) => item !== undefined)
    const top = list.length - 1
    if (wanted.every((item, i) => item.sceneItemIndex === top - (wanted.length - 1 - i))) return
    for (const item of wanted) await request('SetSceneItemIndex', { sceneName, sceneItemId: item.sceneItemId, sceneItemIndex: top })
  }

  async function applyNow(plan: HdmiPlan, scenes: string[]): Promise<void> {
    const video = videoSchema.parse(await request('GetVideoSettings'))
    const canvas = { width: video.baseWidth, height: video.baseHeight }
    const full: Box = { x: 0, y: 0, ...canvas }
    const existing = await sceneNames()
    if (OLD_BAND.scenes.some((name) => existing.has(name))) {
      await removeHdmiLayers(request, OLD_BAND)
      log.info('OBS: gỡ dải "lọc chữ trắng" của bản cũ (lộ nền trình chiếu)')
    }
    if (!existing.has(HDMI_PICTURE_SCENE)) await request('CreateScene', { sceneName: HDMI_PICTURE_SCENE })

    await plan.screen?.prepare(HDMI_PICTURE_SCENE)
    const picture = await only(HDMI_PICTURE_SCENE, plan.screen?.inputName() ?? plan.inputName, plan.screen?.keep)
    const visible = plan.picture !== null && (plan.screen?.visible() ?? true)
    if (picture !== null) await setItem(HDMI_PICTURE_SCENE, picture, boxTransform(plan.picture ?? full), visible)
    await ensureFilter(HDMI_PICTURE_SCENE, CHROMA_FILTER, 'chroma_key_filter_v2', { key_color_type: 'green' }, plan.chroma)

    for (const sceneName of scenes) {
      await ensureItem(sceneName, HDMI_PICTURE_SCENE)
      await pinToCanvas(request, { sceneName, sourceName: HDMI_PICTURE_SCENE, canvas })
      await place(sceneName)
      placed.add(sceneName)
    }
  }

  return {
    /** OBS đang có cảnh phụ HDMI không (không có thì khỏi gỡ). */
    exists: async (): Promise<boolean> => {
      const names = await sceneNames()
      return HDMI_SCENES.some((name) => names.has(name))
    },
    /** Không dùng dây HDMI nữa: gỡ hết cảnh / lớp _HDMI khỏi OBS. */
    remove: (): Promise<void> =>
      serial(async () => {
        placed.clear()
        await removeHdmiLayers(request, { scenes: HDMI_SCENES, inputs: [...OLD_BAND.inputs, SCREEN_INPUT, WINDOW_INPUT] })
      }),
    /** Dựng / cập nhật lớp HDMI theo `plan` trong mọi cảnh `scenes` (cảnh hiện trên nút). Lỗi thì ném ra. */
    apply: (plan: HdmiPlan, scenes: string[]): Promise<void> => serial(() => applyNow(plan, scenes)),
    /** Hiện / ẩn hình ngay (bắt đầu / thoát trình chiếu trên máy này), không dựng lại cả lớp. */
    show: (visible: (sourceName: string) => boolean): Promise<void> =>
      serial(async () => {
        for (const { sceneItemId, sourceName } of await items(HDMI_PICTURE_SCENE))
          await request('SetSceneItemEnabled', { sceneName: HDMI_PICTURE_SCENE, sceneItemId, sceneItemEnabled: visible(sourceName) })
      }),
    markDisconnected: (): void => {
      placed.clear()
      removals.cancel()
    },
    /** Có nguồn mới / đổi thứ tự nguồn trong cảnh: xếp lại lớp HDMI ngay dưới Lời bài hát. Bị xoá: báo dựng lại. */
    attach(client: ObsClient): void {
      removals.attach(client)
      for (const event of ['SceneItemCreated', 'SceneItemListReindexed']) {
        client.on(event, (data) => {
          const parsed = sceneEventSchema.safeParse(data)
          if (!parsed.success || !placed.has(parsed.data.sceneName)) return
          void serial(() => place(parsed.data.sceneName)).catch((error: unknown) =>
            log.warn(`Không xếp được lớp HDMI trong cảnh ${parsed.data.sceneName}: ${message(error)}`),
          )
        })
      }
    },
  }
}

export type ObsHdmi = ReturnType<typeof createObsHdmi>
