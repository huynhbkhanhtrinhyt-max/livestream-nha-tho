// Nguồn của cảnh đang phát cho thẻ Xem live (Daniel chốt 21/12 "bấm 1 nguồn = chỉ chiếu nó"): đọc GetSceneItemList của
// cảnh đang phát, nghe sự kiện OBS để danh sách đổi ngay khi người kỹ thuật thêm / ẩn / đổi tên nguồn trong OBS.
import { z } from 'zod'
import { EMPTY_OBS_SOURCES, type ObsSource, type ObsSources, type UsbCamera } from '../../../shared/obsSources'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import type { ObsClient } from './obsClient'
import { itemListSchema, listedSources, type SceneItem } from './obsSourceList'
import type { SourceFade } from './sourceFade'

const sceneEventSchema = z.object({ sceneName: z.string() })
const enableEventSchema = z.object({ sceneName: z.string(), sceneItemId: z.number(), sceneItemEnabled: z.boolean() })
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
  /** Camera cắm vào máy: đang tắt hay bật, có phải do phần mềm thêm không (usbCameras.read). */
  getUsb?: (sourceName: string) => Promise<UsbCamera | undefined>
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createObsSources({ request, onChange = () => {}, getFade = () => null, getZoom = () => 100, beforeShow = async () => null, getUsb = async () => undefined }: ObsSourcesDeps) {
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
      const listed = listedSources(await load(sceneName), zoomOf)
      const items = await Promise.all(
        listed.map(async (item) => {
          const usb = item.kind === 'camera' ? await getUsb(item.name) : undefined
          return usb ? { ...item, usb } : item
        }),
      )
      set({ scene: sceneName, items })
    } catch (error) {
      log.warn(`Không đọc được nguồn của cảnh ${sceneName}: ${message(error)}`)
    }
  }

  /** Hiện lại các nguồn này (video thì chờ có hình đầu tiên), trước khi nguồn đang chiếu bị gỡ. */
  async function bringBack(sceneName: string, back: ObsSource[]): Promise<void> {
    for (const { id, name } of back) {
      const firstFrame = await beforeShow(name)
      await request('SetSceneItemEnabled', { sceneName, sceneItemId: id, sceneItemEnabled: true })
      await firstFrame?.()
    }
    if (back.length > 0) log.info(`Chiếu lại nguồn trước: ${back.map((item) => item.name).join(', ')} (cảnh ${sceneName})`)
  }

  /** Hiện nguồn được chọn trước (không lúc nào hình đen), rồi ẩn các nguồn khác; mờ dần nếu Cài đặt chọn vậy. */
  function switchTo(wanted: (item: ObsSource) => boolean): Promise<ObsSources> {
    return serial(async () => {
      const scene = state.scene
      if (!scene) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng. Chờ vài giây rồi bấm lại.')
      const all = await load(scene)
      const items = listedSources(all)
      const target = items.find(wanted)
      if (!target) throw new ServiceError('bad-request', 'Không thấy nguồn này trong cảnh đang phát. Bấm F5 (điện thoại: kéo màn hình xuống) rồi thử lại.')
      const { id } = target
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

    /** Bấm 1 nguồn: chỉ chiếu nguồn đó. */
    show: (id: number): Promise<ObsSources> => switchTo((item) => item.id === id),
    /** Ảnh / video vừa thêm: chiếu luôn (26/12). */
    showName: (name: string): Promise<ObsSources> => switchTo((item) => item.name === name),

    /**
     * Sắp gỡ 1 nguồn ở cảnh đang phát mà nó đang chiếu: chiếu lại nguồn trước nó; không nhớ thì camera, không có camera thì nguồn đầu tiên khác.
     * false = cảnh không còn gì khác để chiếu.
     */
    leave(sourceName: string): Promise<boolean> {
      return serial(async () => {
        const scene = state.scene
        if (!scene) return true
        const items = listedSources(await load(scene))
        const others = items.filter((item) => item.name !== sourceName)
        if (others.some((item) => item.visible) || !items.some((item) => item.visible)) return true
        const before = shownBefore.get(scene)
        shownBefore.delete(scene)
        const previous = before?.name === sourceName ? others.filter((item) => before.previous.includes(item.name)) : []
        const back = previous.length > 0 ? previous : [...others.filter((item) => item.kind === 'camera'), ...others].slice(0, 1)
        await bringBack(scene, back)
        return back.length > 0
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
          await bringBack(scene, visible.filter((item) => item.name !== sourceName && shown.previous.includes(item.name)))
        }
      })
    },
  }
}

export type ObsSourcesService = ReturnType<typeof createObsSources>
