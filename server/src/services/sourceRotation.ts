// Xoay (Daniel chốt 24/12, nút ⟳ + ô số độ) và zoom gần / xa (25/12, nút − + và mũi tên) 1 nguồn của cảnh đang phát. Điện thoại làm camera: trang
// /xem-camera tự xoay nên đầy khung (OBS chỉ thấy khung 16:9 có 2 dải đen, xoay trong OBS là hình nhỏ đi). Nguồn khác: đổi
// vị trí trong OBS, nhớ vị trí cũ (data/source-rotation.json) để về 0° là y như trước. Zoom thì nguồn nào cũng làm trong OBS.
import { z } from 'zod'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import type { ObsSource, ObsSources, SourceZoomBody } from '../../../shared/protocol'
import type { ObsBatchRequest } from './obsClient'
import { croppedSize, itemTransformSchema, restoredTransform, rotatedTransform, unrotated, type ItemTransform } from './sourceTransform'
import { lookTo, sameCrop, WHOLE, zoomCrop, zoomTo } from './sourceZoom'

const transformReplySchema = z.object({ sceneItemTransform: itemTransformSchema })
const viewSchema = z.object({ degrees: z.number(), zoom: z.number(), x: z.number(), y: z.number() })
type View = z.infer<typeof viewSchema>
const storedSchema = itemTransformSchema.extend({ view: viewSchema.optional() })
/** "<cảnh>\n<nguồn>" → vị trí lúc chưa xoay, chưa zoom + đang xoay / zoom bao nhiêu (file trước 25/12 chưa có `view`). */
export const storedRotationsSchema = z.record(z.string(), storedSchema)
/** Zoom chạy trong chừng này khung hình cho mượt, vì TV đang thấy. */
const ZOOM_FRAMES = 8
const SIDES = ['cropLeft', 'cropRight', 'cropTop', 'cropBottom'] as const
export type StoredRotations = z.infer<typeof storedRotationsSchema>

export interface SourceRotationDeps {
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** Chạy cả lô lệnh trong OBS, `Sleep` tính bằng khung hình. */
  batch: (requests: ObsBatchRequest[]) => Promise<unknown>
  getSources: () => ObsSources
  /** Nguồn này là điện thoại làm camera: tự xoay rồi trả true. */
  rotatePhone: (sourceName: string, degrees: number) => boolean
  initial: StoredRotations
  save: (stored: StoredRotations) => void
  /** Đọc lại danh sách nguồn (góc mới hiện trên màn hình điều khiển). */
  refresh: (sceneName: string) => Promise<void>
}

export function createSourceRotation({ request, batch, getSources, rotatePhone, initial, save, refresh }: SourceRotationDeps) {
  let originals: StoredRotations = initial
  let queue: Promise<unknown> = Promise.resolve()

  function remember(key: string, original: ItemTransform, view: View): void {
    const { [key]: _old, ...rest } = originals
    originals = view.degrees === 0 && view.zoom === 100 ? rest : { ...rest, [key]: { ...original, view } }
    save(originals)
  }

  /** Vị trí gốc + đang xoay / zoom bao nhiêu. Người kỹ thuật đã sửa tay trong OBS thì lấy chỗ hiện giờ làm gốc. */
  function read(key: string, now: ItemTransform): { original: ItemTransform; view: View } {
    const saved = originals[key]
    if (saved) {
      const view = saved.view ?? { ...WHOLE, degrees: now.rotation }
      const ours = view.zoom > 100 ? sameCrop(now, zoomCrop(saved, view)) : now.rotation !== 0
      // Camera có thể vừa đổi cỡ hình: tính tiếp theo cỡ mới.
      if (ours) return { original: { ...saved, sourceWidth: now.sourceWidth, sourceHeight: now.sourceHeight }, view }
    }
    return { original: now.rotation === 0 ? now : unrotated(now), view: { ...WHOLE, degrees: now.rotation } }
  }

  function placed(original: ItemTransform, view: View, cropped: boolean): Record<string, unknown> {
    const base = view.degrees === 0 && view.zoom === 100 ? restoredTransform(original) : rotatedTransform(original, view.degrees)
    return cropped ? { ...base, ...zoomCrop(original, view) } : base
  }

  /** Zoom từ từ trong OBS. Không chạy được thì thôi: lệnh cuối vẫn đặt đúng chỗ. */
  async function glide(target: Record<string, unknown>, original: ItemTransform, from: View, to: View): Promise<void> {
    const [start, end] = [zoomCrop(original, from), zoomCrop(original, to)]
    const frame = rotatedTransform(original, to.degrees)
    const steps = Array.from({ length: ZOOM_FRAMES - 1 }, (_, i) => (i + 1) / ZOOM_FRAMES).flatMap((part): ObsBatchRequest[] => {
      const crop = Object.fromEntries(SIDES.map((side) => [side, Math.round(start[side] + (end[side] - start[side]) * part)]))
      return [
        { requestType: 'SetSceneItemTransform', requestData: { ...target, sceneItemTransform: { ...frame, ...crop } } },
        { requestType: 'Sleep', requestData: { sleepFrames: 1 } },
      ]
    })
    try {
      await batch(steps)
    } catch (error) {
      log.warn(`Zoom không chạy mượt được, đổi ngay: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  async function changeInObs(sceneName: string, item: ObsSource, change: (view: View) => View): Promise<View> {
    const target = { sceneName, sceneItemId: item.id }
    const current = transformReplySchema.parse(await request('GetSceneItemTransform', target)).sceneItemTransform
    const { width, height } = croppedSize(current)
    if (!width || !height) throw new ServiceError('conflict', `"${item.name}" chưa có hình nên chưa chỉnh được. Chờ có hình rồi bấm lại.`)
    const key = `${sceneName}\n${item.name}`
    const { original, view } = read(key, current)
    const next = change(view)
    const cropped = view.zoom > 100 || next.zoom > 100
    if (cropped && item.visible && view.degrees === next.degrees) await glide(target, original, view, next)
    await request('SetSceneItemTransform', { ...target, sceneItemTransform: placed(original, next, cropped) })
    remember(key, original, next)
    await refresh(sceneName)
    return next
  }

  function find(id: number): { scene: string; item: ObsSource } {
    const { scene, items } = getSources()
    if (!scene) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng. Chờ vài giây rồi bấm lại.')
    const item = items.find((source) => source.id === id)
    if (!item) throw new ServiceError('bad-request', 'Không thấy nguồn này trong cảnh đang phát. Bấm F5 (điện thoại: kéo màn hình xuống) rồi thử lại.')
    return { scene, item }
  }

  /** Bấm liên tục thì làm lần lượt. */
  function inOrder(task: () => Promise<void>): Promise<ObsSources> {
    const run = queue.then(async () => {
      await task()
      return getSources()
    })
    queue = run.catch(() => {})
    return run
  }

  return {
    /** PUT /api/obs/sources/:id/rotation */
    rotate: (id: number, degrees: number): Promise<ObsSources> =>
      inOrder(async () => {
        const { scene, item } = find(id)
        if (!rotatePhone(item.name, degrees)) await changeInObs(scene, item, (view) => ({ ...view, degrees }))
        log.info(`Xoay ${item.name}: ${degrees}°`)
      }),

    /** PUT /api/obs/sources/:id/zoom */
    zoom: (id: number, body: SourceZoomBody): Promise<ObsSources> =>
      inOrder(async () => {
        const { scene, item } = find(id)
        const { zoom } = await changeInObs(scene, item, (view) => ({
          ...('zoom' in body ? zoomTo(view, body.zoom) : lookTo(view, body.look, view.degrees)),
          degrees: view.degrees,
        }))
        if ('zoom' in body) log.info(`Zoom ${item.name}: ${zoom}%`)
      }),

    /** Nguồn vừa thêm đã đặt sẵn góc (video điện thoại quay dọc, 26/12): nhớ vị trí lúc chưa xoay để nút ⟳ tính đúng. */
    adopt(sceneName: string, sourceName: string, original: ItemTransform, degrees: number): void {
      remember(`${sceneName}\n${sourceName}`, original, { ...WHOLE, degrees })
    },

    /** Mức zoom để hiện trên màn hình điều khiển, suy từ vị trí thật trong OBS (sửa tay trong OBS thì về 100). */
    zoomOf(sceneName: string, sourceName: string, transform: unknown): number {
      const now = itemTransformSchema.safeParse(transform)
      return now.success ? read(`${sceneName}\n${sourceName}`, now.data).view.zoom : 100
    },
  }
}

export type SourceRotation = ReturnType<typeof createSourceRotation>
