// Ảnh / video chuẩn bị lúc chưa mở OBS (Daniel chốt 29/12): file nào đã thêm cho buổi này (`prepared`, OBS mở xong là vào cảnh), file nào hiện làm
// hình nền (`chosen`: khung Xem live lúc chưa có OBS + máy chiếu), video tới đâu, bật tiếng chưa. Chỉ nằm trong bộ nhớ: mỗi buổi live bắt đầu sạch.
import { randomBytes } from 'node:crypto'
import type { AudioPatch, MediaStage } from '../../../../shared/protocol'
import { createMediaClock } from './mediaClock'
import type { StoredMedia } from './mediaLibrary'

export interface PreparedSound {
  volumeDb: number
  muted: boolean
}
/** Mới thêm thì tắt tiếng, bấm nút loa mới có tiếng (Daniel chốt 29/12). */
const QUIET: PreparedSound = { volumeDb: 0, muted: true }

export function createMediaStage(now: () => number = Date.now, key = randomBytes(16).toString('hex')) {
  const clock = createMediaClock(now)
  const sounds = new Map<string, PreparedSound>()
  let prepared: StoredMedia[] = []
  let chosen: StoredMedia | null = null

  function choose(item: StoredMedia | null): void {
    chosen = item
    clock.start(item?.kind === 'video' ? item : null)
  }

  return {
    clock,
    get: (): MediaStage => ({ prepared: prepared.map(({ id }) => id), chosen: chosen?.id ?? null }),
    prepared: (): StoredMedia[] => prepared,
    chosen: (): StoredMedia | null => chosen,
    choose,
    /** `wanted` = hiện file này luôn (chọn nhiều file thì chỉ file đầu). */
    prepare(item: StoredMedia, wanted: boolean): void {
      prepared = [item, ...prepared.filter(({ id }) => id !== item.id)]
      if (wanted) choose(item)
    },
    /** Gỡ hoặc xoá: đang chọn nó thì chuyển sang file chuẩn bị gần nhất. */
    drop(id: string): void {
      prepared = prepared.filter((item) => item.id !== id)
      sounds.delete(id)
      if (chosen?.id === id) choose(prepared[0] ?? null)
    },
    /** OBS vừa mở: lấy ra để đưa vào cảnh, file thêm trước đứng trước. */
    takePrepared(): StoredMedia[] {
      const items = [...prepared].reverse()
      prepared = []
      return items
    },
    soundOf: (id: string): PreparedSound => sounds.get(id) ?? QUIET,
    setSound(id: string, patch: AudioPatch): void {
      sounds.set(id, { ...(sounds.get(id) ?? QUIET), ...patch })
    },
    /** Link file cho thẻ <img> / <video>: thẻ đó không gửi được token nên dùng mã bí mật, đổi mỗi lần bật server. */
    /** `light`: bản nhẹ (lightVideos), link phải khác thì trang mới mở lại file. */
    urlOf: (id: string, light = false): string => `/api/media-file/${id}?key=${key}${light ? '&nhe=1' : ''}`,
    opens: (given: string): boolean => given === key,
  }
}

export type MediaStageStore = ReturnType<typeof createMediaStage>
