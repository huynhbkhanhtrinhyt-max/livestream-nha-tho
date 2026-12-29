// Chiếu video không loé đen (tách khỏi mediaService.ts 29/12): xoá hình cuối của lần trước, rồi chờ tới khi có khung hình đầu tiên mới cho ẩn nguồn cũ.
import type { MediaObs } from './mediaObs'

/** Chờ video có hình đầu tiên tối đa chừng này rồi mới ẩn nguồn cũ. */
export const FIRST_FRAME_MS = 1_500
const CLEAR_MS = 400
/** Hiện chừng này mà chưa có hình thì bảo chạy lại từ đầu. */
const NUDGE_MS = 400
const FRAME_CHECK_MS = 30
/** Có khung hình rồi thì chờ thêm hơn 1 nhịp vẽ của OBS (30 hình/giây) cho nó lên hình. */
const DRAWN_MS = 50

export interface FirstFrameDeps {
  obs: Pick<MediaObs, 'act' | 'hasPicture'>
  currentScene: () => string | null
  now: () => number
  sleep: (ms: number) => Promise<void>
}

/** Gọi ngay trước khi hiện nguồn; trả hàm chờ hình đầu tiên. */
export async function readyFirstFrame({ obs, currentScene, now, sleep }: FirstFrameDeps, name: string): Promise<() => Promise<void>> {
  /** Chờ tới khi nguồn có (hoặc hết) khung hình, tối đa `maxMs`. Trả `false` khi hết giờ mà chưa được. */
  async function untilPicture(wanted: boolean, maxMs: number): Promise<boolean> {
    const deadline = now() + maxMs
    while (now() < deadline) {
      const scene = currentScene()
      if (!scene || (await obs.hasPicture(scene, name).catch(() => !wanted)) === wanted) return true
      await sleep(FRAME_CHECK_MS)
    }
    return false
  }

  // Video vừa thêm chưa có hình cũ thì ĐỪNG ra lệnh dừng: OBS làm lệnh đó cùng nhịp với lúc nguồn được hiện, có khi chạy lên rồi bị dừng ngay, video
  // đứng im (gặp 29/12).
  const scene = currentScene()
  if (scene && (await obs.hasPicture(scene, name).catch(() => false))) {
    await obs.act(name, 'stop').catch(() => {})
    // OBS xoá hình cũ sau lệnh dừng một chút: không chờ thì tưởng nhầm hình cũ là hình mới, tới lúc nó bị xoá là loé đen.
    await untilPicture(false, CLEAR_MS)
  }
  return async () => {
    if (!(await untilPicture(true, NUDGE_MS))) {
      await obs.act(name, 'restart').catch(() => {})
      await untilPicture(true, FIRST_FRAME_MS)
    }
    await sleep(DRAWN_MS)
  }
}
