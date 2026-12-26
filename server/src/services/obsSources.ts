// Nguồn của cảnh đang phát cho thẻ Xem live (Daniel chốt 21/12 "bấm 1 nguồn = chỉ chiếu nó"): đọc GetSceneItemList của
// cảnh đang phát, nghe sự kiện OBS để danh sách đổi ngay khi người kỹ thuật thêm / ẩn / đổi tên nguồn trong OBS.
import { z } from 'zod'
import { EMPTY_OBS_SOURCES, normalizeRotation, type ObsSource, type ObsSourceKind, type ObsSources } from '../../../shared/obsSources'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import type { ObsClient } from './obsClient'
import { isAudioOnlyKind, isManagedSource } from './obsManaged'
import type { SourceFade } from './sourceFade'

const itemSchema = z.object({
  sceneItemId: z.number(),
  sceneItemIndex: z.number(),
  sourceName: z.string(),
  inputKind: z.string().nullable().optional(),
  isGroup: z.boolean().nullable().optional(),
  sceneItemEnabled: z.boolean(),
  sceneItemTransform: z.looseObject({ rotation: z.number() }).optional(),
})
const itemListSchema = z.object({ sceneItems: z.array(itemSchema) })
const sceneEventSchema = z.object({ sceneName: z.string() })
const enableEventSchema = z.object({ sceneName: z.string(), sceneItemId: z.number(), sceneItemEnabled: z.boolean() })
type SceneItem = z.infer<typeof itemSchema>

const KIND_PATTERNS: Array<[RegExp, ObsSourceKind]> = [
  [/^(dshow_input|av_capture_input|v4l2_input|decklink)/, 'camera'],
  [/^(window_capture|game_capture|xcomposite_input)/, 'window'],
  [/^(monitor_capture|screen_capture|display_capture|xshm_input)/, 'screen'],
  [/^browser_source/, 'browser'],
  [/^(image_source|slideshow|color_source)/, 'image'],
  [/^(ffmpeg_source|vlc_source)/, 'media'],
]

/** Loại nguồn để chọn biểu tượng; không có inputKind (cảnh lồng, nhóm) = 'scene'. */
export function sourceKind(inputKind: string | null | undefined, isGroup?: boolean | null): ObsSourceKind {
  if (!inputKind || isGroup) return 'scene'
  return KIND_PATTERNS.find(([pattern]) => pattern.test(inputKind))?.[1] ?? 'other'
}

/** Nguồn hiện trong danh sách: bỏ lớp tự động và nguồn chỉ có tiếng; thứ tự trên → dưới như bảng Sources của OBS. */
export function listedSources(items: SceneItem[], zoomOf: (item: SceneItem) => number = () => 100): ObsSource[] {
  return items
    .filter((item) => !isManagedSource(item.sourceName) && !isAudioOnlyKind(item.inputKind ?? ''))
    .sort((a, b) => b.sceneItemIndex - a.sceneItemIndex)
    .map((item) => ({
      id: item.sceneItemId,
      name: item.sourceName,
      kind: sourceKind(item.inputKind, item.isGroup),
      visible: item.sceneItemEnabled,
      rotation: normalizeRotation(item.sceneItemTransform?.rotation ?? 0),
      zoom: zoomOf(item),
    }))
}

export interface ObsSourcesDeps {
  /** obsService.request; OBS chưa nối thì ném ServiceError. */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  onChange?: () => void
  /** Mờ dần khi đổi nguồn; null = cắt ngay (chọn trong Cài đặt). */
  getFade?: () => SourceFade | null
  /** Mức zoom của nguồn, suy từ vị trí hiện giờ trong OBS (sourceRotation.zoomOf). */
  getZoom?: (sceneName: string, sourceName: string, transform: unknown) => number
  /** Sắp chiếu nguồn này (mediaService.beforeShow): trả hàm chờ video có hình đầu tiên, xong mới ẩn nguồn cũ; null = khỏi chờ. */
  beforeShow?: (sourceName: string) => Promise<(() => Promise<void>) | null>
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createObsSources({ request, onChange = () => {}, getFade = () => null, getZoom = () => 100, beforeShow = async () => null }: ObsSourcesDeps) {
  let state: ObsSources = EMPTY_OBS_SOURCES
  let queue: Promise<unknown> = Promise.resolve()
  /** Mỗi cảnh: nguồn vừa bấm chiếu + các nguồn đang hiện ngay trước đó (để chiếu lại khi nguồn đó bị gỡ). */
  const shownBefore = new Map<string, { name: string; previous: string[] }>()

  /** Chạy lần lượt: sự kiện OBS tới dồn dập không đọc chồng nhau. */
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task, task)
    queue = run.catch(() => {})
    return run
  }

  function set(next: ObsSources): void {
    if (JSON.stringify(next) === JSON.stringify(state)) return
    state = next
    onChange()
  }

  async function load(sceneName: string): Promise<SceneItem[]> {
    return itemListSchema.parse(await request('GetSceneItemList', { sceneName })).sceneItems
  }

  async function reload(sceneName: string): Promise<void> {
    try {
      const zoomOf = (item: SceneItem) => getZoom(sceneName, item.sourceName, item.sceneItemTransform)
      set({ scene: sceneName, items: listedSources(await load(sceneName), zoomOf) })
    } catch (error) {
      log.warn(`Không đọc được nguồn của cảnh ${sceneName}: ${message(error)}`)
    }
  }

  const reloadIfCurrent = (data: unknown) => {
    const parsed = sceneEventSchema.safeParse(data)
    if (parsed.success && parsed.data.sceneName === state.scene) void serial(() => reload(parsed.data.sceneName))
  }

  return {
    getState: (): ObsSources => state,

    /** OBS vừa nối / đổi cảnh đang phát: đọc lại nguồn của cảnh đó. null = OBS chưa nối. */
    refresh(sceneName: string | null): Promise<void> {
      if (!sceneName) {
        set(EMPTY_OBS_SOURCES)
        return Promise.resolve()
      }
      return serial(() => reload(sceneName))
    },
    markDisconnected: (): void => set(EMPTY_OBS_SOURCES),

    /** Gắn sự kiện vào client OBS vừa tạo. */
    attach(client: ObsClient): void {
      client.on('CurrentProgramSceneChanged', (data) => {
        const parsed = sceneEventSchema.safeParse(data)
        if (parsed.success) void serial(() => reload(parsed.data.sceneName))
      })
      for (const event of ['SceneItemCreated', 'SceneItemRemoved', 'SceneItemListReindexed']) client.on(event, reloadIfCurrent)
      client.on('SceneItemEnableStateChanged', (data) => {
        const parsed = enableEventSchema.safeParse(data)
        if (!parsed.success || parsed.data.sceneName !== state.scene) return
        const { sceneItemId, sceneItemEnabled } = parsed.data
        set({ ...state, items: state.items.map((item) => (item.id === sceneItemId ? { ...item, visible: sceneItemEnabled } : item)) })
      })
      client.on('InputNameChanged', () => {
        const scene = state.scene
        if (scene) void serial(() => reload(scene))
      })
    },

    /** Bấm 1 nguồn: hiện nguồn đó trước (không lúc nào hình đen), rồi ẩn các nguồn khác; mờ dần nếu Cài đặt chọn vậy. */
    show(id: number): Promise<ObsSources> {
      return serial(async () => {
        const scene = state.scene
        if (!scene) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng. Chờ vài giây rồi bấm lại.')
        const all = await load(scene)
        const items = listedSources(all)
        const target = items.find((item) => item.id === id)
        if (!target) throw new ServiceError('bad-request', 'Không thấy nguồn này trong cảnh đang phát. Bấm F5 (điện thoại: kéo màn hình xuống) rồi thử lại.')
        const previous = items.filter((item) => item.visible && item.id !== id).map((item) => item.name)
        if (previous.length > 0 || shownBefore.get(scene)?.name !== target.name) shownBefore.set(scene, { name: target.name, previous })
        const enable = (sceneItemId: number, sceneItemEnabled: boolean) =>
          request('SetSceneItemEnabled', { sceneName: scene, sceneItemId, sceneItemEnabled })
        const showTarget = async () => {
          if (target.visible) return
          const firstFrame = await beforeShow(target.name)
          await enable(id, true)
          await firstFrame?.()
        }
        const hideOthers = async () => {
          for (const item of items) if (item.id !== id && item.visible) await enable(item.id, false)
        }
        const fade = getFade()
        const targetItem = all.find((item) => item.sceneItemId === id)
        if (fade && targetItem) {
          const others = all.filter((item) => item.sceneItemId !== id && items.some((listed) => listed.id === item.sceneItemId))
          await fade.run(targetItem, others, showTarget, hideOthers)
        } else {
          await showTarget()
          await hideOthers()
        }
        log.info(`Nguồn đang chiếu: ${target.name} (cảnh ${scene})`)
        await reload(scene)
        return state
      })
    },

    /** Sắp gỡ nguồn `sourceName`: cảnh nào đang chỉ chiếu nó thì hiện lại (các) nguồn đã chiếu ngay trước, TV không bị đen. */
    restoreBefore(sourceName: string): Promise<void> {
      return serial(async () => {
        for (const [scene, shown] of shownBefore) {
          if (shown.name !== sourceName) continue
          shownBefore.delete(scene)
          const visible = listedSources(await load(scene))
          if (visible.some((item) => item.visible && item.name !== sourceName) || !visible.some((item) => item.visible)) continue
          const back = visible.filter((item) => item.name !== sourceName && shown.previous.includes(item.name))
          for (const item of back) await request('SetSceneItemEnabled', { sceneName: scene, sceneItemId: item.id, sceneItemEnabled: true })
          if (back.length > 0) log.info(`Chiếu lại nguồn trước: ${back.map((item) => item.name).join(', ')} (cảnh ${scene})`)
        }
      })
    },
  }
}

export type ObsSourcesService = ReturnType<typeof createObsSources>
