// Đọc danh sách nguồn của 1 cảnh OBS (tách khỏi obsSources.ts cho gọn, 26/12): loại nguồn, nguồn nào hiện cho người vận hành, thứ tự.
import { z } from 'zod'
import { normalizeRotation, type ObsSource, type ObsSourceKind } from '../../../shared/obsSources'
import { isAudioOnlyKind, isManagedSource } from './obsManaged'

const itemSchema = z.object({
  sceneItemId: z.number(),
  sceneItemIndex: z.number(),
  sourceName: z.string(),
  inputKind: z.string().nullable().optional(),
  isGroup: z.boolean().nullable().optional(),
  sceneItemEnabled: z.boolean(),
  sceneItemTransform: z.looseObject({ rotation: z.number() }).optional(),
})
export const itemListSchema = z.object({ sceneItems: z.array(itemSchema) })
export type SceneItem = z.infer<typeof itemSchema>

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
