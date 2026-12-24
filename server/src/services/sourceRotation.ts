// Xoay 1 nguồn của cảnh đang phát (Daniel chốt 24/12, nút ⟳ + ô số độ ở "Nguồn trong cảnh"). Điện thoại làm camera: trang
// /xem-camera tự xoay nên đầy khung (OBS chỉ thấy khung 16:9 có 2 dải đen, xoay trong OBS là hình nhỏ đi). Nguồn khác: đổi
// vị trí trong OBS, nhớ vị trí cũ (data/source-rotation.json) để về 0° là y như trước.
import { z } from 'zod'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import type { ObsSources } from '../../../shared/protocol'
import { croppedSize, itemTransformSchema, restoredTransform, rotatedTransform, unrotated, type ItemTransform } from './sourceTransform'

const transformReplySchema = z.object({ sceneItemTransform: itemTransformSchema })
/** "<cảnh>\n<nguồn>" → vị trí lúc chưa xoay. */
export const storedRotationsSchema = z.record(z.string(), itemTransformSchema)
export type StoredRotations = z.infer<typeof storedRotationsSchema>

export interface SourceRotationDeps {
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  getSources: () => ObsSources
  /** Nguồn này là điện thoại làm camera: tự xoay rồi trả true. */
  rotatePhone: (sourceName: string, degrees: number) => boolean
  initial: StoredRotations
  save: (stored: StoredRotations) => void
  /** Đọc lại danh sách nguồn (góc mới hiện trên màn hình điều khiển). */
  refresh: (sceneName: string) => Promise<void>
}

export function createSourceRotation({ request, getSources, rotatePhone, initial, save, refresh }: SourceRotationDeps) {
  let originals: StoredRotations = initial
  let queue: Promise<unknown> = Promise.resolve()

  function remember(key: string, original: ItemTransform | null): void {
    const { [key]: _old, ...rest } = originals
    originals = original ? { ...rest, [key]: original } : rest
    save(originals)
  }

  async function rotateInObs(sceneName: string, item: { id: number; name: string }, degrees: number): Promise<void> {
    const target = { sceneName, sceneItemId: item.id }
    const current = transformReplySchema.parse(await request('GetSceneItemTransform', target)).sceneItemTransform
    const { width, height } = croppedSize(current)
    if (!width || !height) throw new ServiceError('conflict', `"${item.name}" chưa có hình nên chưa xoay được. Chờ có hình rồi bấm lại.`)
    const key = `${sceneName}\n${item.name}`
    const original = current.rotation === 0 ? current : (originals[key] ?? unrotated(current))
    const next = degrees === 0 ? restoredTransform(original) : rotatedTransform(original, degrees)
    await request('SetSceneItemTransform', { ...target, sceneItemTransform: next })
    remember(key, degrees === 0 ? null : original)
  }

  async function run(id: number, degrees: number): Promise<ObsSources> {
    const { scene, items } = getSources()
    if (!scene) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng. Chờ vài giây rồi bấm lại.')
    const item = items.find((source) => source.id === id)
    if (!item) throw new ServiceError('bad-request', 'Không thấy nguồn này trong cảnh đang phát. Bấm F5 (điện thoại: kéo màn hình xuống) rồi thử lại.')
    if (!rotatePhone(item.name, degrees)) {
      await rotateInObs(scene, item, degrees)
      await refresh(scene)
    }
    log.info(`Xoay ${item.name}: ${degrees}°`)
    return getSources()
  }

  return {
    /** PUT /api/obs/sources/:id/rotation. Bấm ⟳ liên tục thì làm lần lượt. */
    rotate(id: number, degrees: number): Promise<ObsSources> {
      const task = queue.then(() => run(id, degrees))
      queue = task.catch(() => {})
      return task
    },
  }
}

export type SourceRotation = ReturnType<typeof createSourceRotation>
