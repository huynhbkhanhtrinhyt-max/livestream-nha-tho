// Lớp / cảnh phụ HDMI bị xoá trong OBS giữa buổi (Daniel chốt 22/12 "Fix luôn", cùng kiểu lớp Lời bài hát): trước đây chỉ
// có lại khi OBS nối lại hoặc danh sách cảnh đổi, nên slide qua dây HDMI không lên live. Xoá 1 cảnh = cả loạt sự kiện:
// gom lại rồi báo dựng lại 1 lần (obsHdmi → hdmiService.refreshObs).
import { z } from 'zod'
import type { ObsClient } from './obsClient'

const removedSchema = z.object({ sourceName: z.string(), sceneName: z.string(), inputName: z.string() }).partial()
/** Sự kiện xoá của OBS → trường chứa tên thứ vừa bị xoá. */
const NAME_FIELD = { SceneItemRemoved: 'sourceName', SceneRemoved: 'sceneName', InputRemoved: 'inputName' } as const
export const REBUILD_DELAY_MS = 300

/** Theo dõi các tên `names` bị xoá; hết loạt sự kiện thì gọi `onRemoved` 1 lần. `cancel` khi mất OBS. */
export function createRemovalWatch(names: ReadonlySet<string>, onRemoved: () => void, delayMs = REBUILD_DELAY_MS) {
  let timer: ReturnType<typeof setTimeout> | null = null

  function cancel(): void {
    if (timer) clearTimeout(timer)
    timer = null
  }

  return {
    cancel,
    attach(client: ObsClient): void {
      for (const [event, field] of Object.entries(NAME_FIELD)) {
        client.on(event, (data) => {
          const name = removedSchema.safeParse(data).data?.[field]
          if (!name || !names.has(name)) return
          cancel()
          timer = setTimeout(() => {
            timer = null
            onRemoved()
          }, delayMs)
        })
      }
    },
  }
}
