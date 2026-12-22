// Lớp hình HDMI trong OBS (Daniel chốt 21/12). Phần mềm tự dựng 3 cảnh phụ (tên bắt đầu "_" nên không hiện trên nút
// chọn cảnh, không nằm trong danh sách nguồn) rồi đặt 2 cảnh phụ vào mọi cảnh, ngay dưới lớp "Lời bài hát (tự động)":
// - HDMI_PICTURE_SCENE: nguồn HDMI ở góc (Cửa sổ nhỏ) hoặc phủ kín (Toàn màn hình); bộ lọc Xoá nền xanh trên cảnh này.
// - HDMI_BAND_SCENE: Lời tự động kiểu "lọc chữ trắng": nền đen mờ + dải giữa slide lấy từ HDMI_LUMA_SCENE (nguồn HDMI
//   có bộ lọc Luma Key bỏ phần tối, chỉ giữ chữ sáng).
// Bật/tắt, vị trí, bộ lọc đều đổi bên trong cảnh phụ, nên cảnh của người vận hành chỉ cần chứa sẵn 2 lớp này.
// Lớp / cảnh phụ bị xoá trong OBS giữa buổi thì báo `onRemoved` để dựng lại (obsHdmiWatch, 22/12).
import { z } from 'zod'
import { log } from '../lib/log'
import { BAND_COLOR, bandLayout, boxTransform, positionTransform, type Box } from './hdmiLayout'
import { obsErrorCode, type ObsClient } from './obsClient'
import { removeHdmiLayers } from './obsHdmiRemove'
import { createRemovalWatch } from './obsHdmiWatch'
import { LYRICS_INPUT_NAME } from './obsOverlay'

export const HDMI_PICTURE_SCENE = '_HDMI hình (tự động)'
export const HDMI_LUMA_SCENE = '_HDMI lọc chữ (tự động)'
export const HDMI_BAND_SCENE = '_HDMI dải lời (tự động)'
export const HDMI_BAND_BACKGROUND = '_HDMI nền dải lời (tự động)'
/** Thứ tự gỡ: cảnh chứa cảnh khác trước. */
const HDMI_SCENES = [HDMI_BAND_SCENE, HDMI_LUMA_SCENE, HDMI_PICTURE_SCENE]
const CHROMA_FILTER = 'Xoá nền xanh (tự động)'
const LUMA_FILTER = 'Lọc chữ trắng (tự động)'
/** Giữ phần sáng hơn ~55% (chữ trắng), phần tối thành trong suốt. */
const LUMA_SETTINGS = { luma_min: 0.55, luma_min_smooth: 0.08, luma_max: 1, luma_max_smooth: 0 }
const OBS_RESOURCE_NOT_FOUND = 600

export interface HdmiPlan {
  /** Nguồn OBS là hình HDMI; null = chưa chọn. */
  inputName: string | null
  /** Khung hình HDMI (Cửa sổ nhỏ / Toàn màn hình); null = ẩn. */
  picture: Box | null
  chroma: boolean
  /** Hiện dải lời "lọc chữ trắng". */
  band: boolean
}

const sceneListSchema = z.object({ scenes: z.array(z.object({ sceneName: z.string() })) })
const itemsSchema = z.object({
  sceneItems: z.array(z.object({ sceneItemId: z.number(), sceneItemIndex: z.number(), sourceName: z.string() })),
})
const createdSchema = z.object({ sceneItemId: z.number() })
const videoSchema = z.object({ baseWidth: z.number(), baseHeight: z.number() })
const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })
const filterSchema = z.object({ filterEnabled: z.boolean() })
const sceneEventSchema = z.object({ sceneName: z.string() })

type Request = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createObsHdmi({ request, onRemoved = () => {} }: { request: Request; onRemoved?: () => void }) {
  let queue: Promise<unknown> = Promise.resolve()
  /** Cảnh của người vận hành đã có 2 lớp HDMI (có nguồn mới / đổi thứ tự thì xếp lại). */
  const placed = new Set<string>()
  const removals = createRemovalWatch(new Set([HDMI_PICTURE_SCENE, HDMI_LUMA_SCENE, HDMI_BAND_SCENE, HDMI_BAND_BACKGROUND]), onRemoved)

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

  /** Cảnh phụ chỉ chứa đúng `sourceName` (đổi nguồn HDMI thì bỏ nguồn cũ). Trả sceneItemId; null = không có nguồn. */
  async function only(sceneName: string, sourceName: string | null): Promise<number | null> {
    let id: number | null = null
    for (const item of await items(sceneName)) {
      if (item.sourceName === sourceName && id === null) id = item.sceneItemId
      else await request('RemoveSceneItem', { sceneName, sceneItemId: item.sceneItemId })
    }
    return sourceName && id === null ? create(sceneName, sourceName, false) : id
  }

  async function ensureItem(sceneName: string, sourceName: string): Promise<number> {
    const found = (await items(sceneName)).find((item) => item.sourceName === sourceName)
    return found ? found.sceneItemId : create(sceneName, sourceName, true)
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

  /** Nền đen mờ của dải lời (nguồn màu riêng trong cảnh dải lời). */
  async function ensureBackground(box: Box): Promise<number> {
    const inputSettings = { color: BAND_COLOR, width: box.width, height: box.height }
    const { inputs } = inputListSchema.parse(await request('GetInputList'))
    if (inputs.some((input) => input.inputName === HDMI_BAND_BACKGROUND)) {
      await request('SetInputSettings', { inputName: HDMI_BAND_BACKGROUND, inputSettings })
      return ensureItem(HDMI_BAND_SCENE, HDMI_BAND_BACKGROUND)
    }
    const created = await request('CreateInput', {
      sceneName: HDMI_BAND_SCENE,
      inputName: HDMI_BAND_BACKGROUND,
      inputKind: 'color_source_v3',
      inputSettings,
      sceneItemEnabled: false,
    })
    return createdSchema.parse(created).sceneItemId
  }

  /** Cảnh của người vận hành: thứ tự trên cùng là [hình HDMI, dải lời, Lời bài hát] (Lời bài hát trên cùng). */
  async function place(sceneName: string): Promise<void> {
    const list = await items(sceneName)
    const wanted = [HDMI_PICTURE_SCENE, HDMI_BAND_SCENE, LYRICS_INPUT_NAME]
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
    for (const sceneName of HDMI_SCENES)
      if (!existing.has(sceneName)) await request('CreateScene', { sceneName })

    const picture = await only(HDMI_PICTURE_SCENE, plan.inputName)
    if (picture !== null) await setItem(HDMI_PICTURE_SCENE, picture, boxTransform(plan.picture ?? full), plan.picture !== null)
    await ensureFilter(HDMI_PICTURE_SCENE, CHROMA_FILTER, 'chroma_key_filter_v2', { key_color_type: 'green' }, plan.chroma)

    const luma = await only(HDMI_LUMA_SCENE, plan.inputName)
    if (luma !== null) await setItem(HDMI_LUMA_SCENE, luma, boxTransform(full), true)
    await ensureFilter(HDMI_LUMA_SCENE, LUMA_FILTER, 'luma_key_filter_v2', LUMA_SETTINGS, true)

    const band = bandLayout(canvas)
    const showBand = plan.band && plan.inputName !== null
    const background = await ensureBackground(band.background)
    const text = await ensureItem(HDMI_BAND_SCENE, HDMI_LUMA_SCENE)
    await setItem(HDMI_BAND_SCENE, background, positionTransform(band.background), showBand)
    await setItem(HDMI_BAND_SCENE, text, boxTransform(band.text, { top: band.cropTop, bottom: band.cropBottom }), showBand)
    await request('SetSceneItemIndex', { sceneName: HDMI_BAND_SCENE, sceneItemId: background, sceneItemIndex: 0 })

    for (const sceneName of scenes) {
      await ensureItem(sceneName, HDMI_PICTURE_SCENE)
      await ensureItem(sceneName, HDMI_BAND_SCENE)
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
        await removeHdmiLayers(request, { scenes: HDMI_SCENES, inputs: [HDMI_BAND_BACKGROUND] })
      }),
    /** Dựng / cập nhật lớp HDMI theo `plan` trong mọi cảnh `scenes` (cảnh hiện trên nút). Lỗi thì ném ra. */
    apply: (plan: HdmiPlan, scenes: string[]): Promise<void> => serial(() => applyNow(plan, scenes)),
    markDisconnected: (): void => {
      placed.clear()
      removals.cancel()
    },
    /** Có nguồn mới / đổi thứ tự nguồn trong cảnh: xếp lại 2 lớp HDMI ngay dưới Lời bài hát. Bị xoá: báo dựng lại. */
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
