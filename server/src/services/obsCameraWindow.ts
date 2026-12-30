// Dựng cửa sổ nhỏ của camera / video trong OBS (Daniel chốt 30/12): 1 cảnh phụ chứa bản sao các nguồn đang chiếu của cảnh đang phát (cùng vị trí, zoom,
// góc xoay), đặt trên cùng cảnh đó và thu nhỏ vào góc. Nguồn gốc không bị đụng tới, nên bỏ cửa sổ nhỏ là hình về y như cũ. OBS không cộng đôi tiếng khi 1
// nguồn nằm 2 chỗ (đo 30/12 trên OBS 33.0.3).
import { z } from 'zod'
import type { CameraWindowPlace } from '../../../shared/protocol'
import { log } from '../lib/log'
import { cornerAlignment, emptyMargins } from './contentBox'
import { boxTransform, pictureBox } from './hdmiLayout'
import { CAMERA_WINDOW_SCENE } from './obsLayers'
import { itemListSchema, listedSources, type SceneItem } from './obsSourceList'
import { frameSizeSchema, itemTransformSchema, restoredTransform } from './sourceTransform'

type Request = (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
const sceneListSchema = z.object({ scenes: z.array(z.object({ sceneName: z.string() })) })
const createdSchema = z.object({ sceneItemId: z.number() })
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Đặt bản sao đúng như nguồn gốc. */
function copiedTransform(item: SceneItem): Record<string, unknown> {
  const { cropLeft, cropRight, cropTop, cropBottom, rotation, ...rest } = itemTransformSchema.parse(item.sceneItemTransform)
  return { ...restoredTransform({ ...rest, cropLeft, cropRight, cropTop, cropBottom, rotation }), rotation, cropLeft, cropRight, cropTop, cropBottom }
}

export function createObsCameraWindow(request: Request) {
  const items = async (sceneName: string) => itemListSchema.parse(await request('GetSceneItemList', { sceneName })).sceneItems
  const sceneNames = async () => sceneListSchema.parse(await request('GetSceneList')).scenes.map((scene) => scene.sceneName)
  const layerIn = async (sceneName: string) => (await items(sceneName)).find((item) => item.sourceName === CAMERA_WINDOW_SCENE)
  const enable = (sceneName: string, sceneItemId: number, sceneItemEnabled: boolean) =>
    request('SetSceneItemEnabled', { sceneName, sceneItemId, sceneItemEnabled })

  /** Cảnh phụ chứa đúng các nguồn `wanted` (dưới → trên). */
  async function fill(wanted: SceneItem[]): Promise<void> {
    const inside = await items(CAMERA_WINDOW_SCENE)
    for (const item of inside) {
      if (!wanted.some(({ sourceName }) => sourceName === item.sourceName)) await request('RemoveSceneItem', { sceneName: CAMERA_WINDOW_SCENE, sceneItemId: item.sceneItemId })
    }
    let index = 0
    for (const source of wanted) {
      const { sourceName } = source
      try {
        // Cảnh lồng trong cảnh: cảnh đó mà còn lớp này thì thành vòng, OBS từ chối.
        if (!source.inputKind) {
          const nested = await layerIn(sourceName).catch(() => undefined)
          if (nested) await request('RemoveSceneItem', { sceneName: sourceName, sceneItemId: nested.sceneItemId })
        }
        const there = inside.find((item) => item.sourceName === sourceName)
        const sceneItemId = there?.sceneItemId ?? createdSchema.parse(await request('CreateSceneItem', { sceneName: CAMERA_WINDOW_SCENE, sourceName, sceneItemEnabled: true })).sceneItemId
        const target = { sceneName: CAMERA_WINDOW_SCENE, sceneItemId }
        await request('SetSceneItemTransform', { ...target, sceneItemTransform: copiedTransform(source) })
        await request('SetSceneItemIndex', { ...target, sceneItemIndex: index++ })
      } catch (error) {
        log.warn(`Cửa sổ nhỏ: chưa đưa được "${sourceName}" vào: ${message(error)}`)
      }
    }
  }

  return {
    /** Hiện ở cảnh `sceneName`. */
    async show(sceneName: string, { corner, size }: CameraWindowPlace): Promise<void> {
      const { baseWidth, baseHeight } = frameSizeSchema.parse(await request('GetVideoSettings'))
      const scenes = await sceneNames()
      if (!scenes.includes(CAMERA_WINDOW_SCENE)) await request('CreateScene', { sceneName: CAMERA_WINDOW_SCENE })
      const all = await items(sceneName)
      const shown = listedSources(all).filter((source) => source.visible).map(({ id }) => id)
      const wanted = all.filter((item) => shown.includes(item.sceneItemId)).sort((a, b) => a.sceneItemIndex - b.sceneItemIndex)
      await fill(wanted)

      const old = all.find((item) => item.sourceName === CAMERA_WINDOW_SCENE)
      const sceneItemId = old?.sceneItemId ?? createdSchema.parse(await request('CreateSceneItem', { sceneName, sourceName: CAMERA_WINDOW_SCENE, sceneItemEnabled: false })).sceneItemId
      const box = pictureBox('window', corner, size, { width: baseWidth, height: baseHeight })
      // Hình không phải 16:9 (ảnh dọc, camera 4:3): bỏ phần trống 2 bên và canh sát góc, không thì nhìn như cách mép rất xa (Daniel báo 30/12).
      if (box) await request('SetSceneItemTransform', { sceneName, sceneItemId, sceneItemTransform: { ...boxTransform(box), ...emptyMargins(wanted, baseWidth, baseHeight), boundsAlignment: cornerAlignment(corner) } })
      await request('SetSceneItemLocked', { sceneName, sceneItemId, sceneItemLocked: true })
      const top = all.length - (old ? 1 : 0)
      if (old?.sceneItemIndex !== top) await request('SetSceneItemIndex', { sceneName, sceneItemId, sceneItemIndex: top })
      if (!old?.sceneItemEnabled) await enable(sceneName, sceneItemId, true)
    },

    /** Ẩn ở mọi cảnh (trừ `except`). Ẩn hết thì bỏ luôn các bản sao, để gỡ nguồn gốc là nguồn mất hẳn. */
    async hide(except: string | null = null): Promise<void> {
      const scenes = await sceneNames()
      if (!scenes.includes(CAMERA_WINDOW_SCENE)) return
      for (const sceneName of scenes) {
        if (sceneName === CAMERA_WINDOW_SCENE || sceneName === except) continue
        const layer = await layerIn(sceneName)
        if (layer?.sceneItemEnabled) await enable(sceneName, layer.sceneItemId, false)
      }
      if (except === null) await fill([])
    },
  }
}

export type ObsCameraWindow = ReturnType<typeof createObsCameraWindow>
