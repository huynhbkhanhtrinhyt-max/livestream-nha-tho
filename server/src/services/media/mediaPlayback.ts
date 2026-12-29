// Tạm dừng, chiếu lại, tua video đang chiếu (Daniel chốt 26/12 + 29/12). Có OBS thì ra lệnh cho OBS; chưa mở OBS thì chỉ chỉnh đồng hồ
// (mediaClock), khung Xem live và máy chiếu tự đi theo. Tách khỏi mediaService.ts cho gọn.
import type { MediaAction, MediaPlay } from '../../../../shared/protocol'
import { ServiceError } from '../../lib/serviceError'
import type { MediaLibrary, StoredMedia } from './mediaLibrary'
import type { MediaObs } from './mediaObs'
import type { createMediaPlays } from './mediaPlays'
import type { MediaStageStore } from './mediaStage'

/** Tua sát cuối quá thì OBS coi là hết video: chừa lại chừng này. */
const END_MARGIN_MS = 250

export interface MediaPlaybackDeps {
  library: Pick<MediaLibrary, 'get'>
  obs: Pick<MediaObs, 'act' | 'seek' | 'status'>
  stage: MediaStageStore
  plays: Pick<ReturnType<typeof createMediaPlays>, 'of' | 'poll'>
  /** Cảnh đang phát; OBS chưa sẵn sàng = null. */
  currentScene: () => string | null
  isShowing: (name: string) => boolean
  onChange: () => void
}

export function createMediaPlayback({ library, obs, stage, plays, currentScene, isShowing, onChange }: MediaPlaybackDeps) {
  /** Chưa mở OBS mà đang là hình của khung Xem live. */
  const isStaged = (id: string) => !currentScene() && stage.chosen()?.id === id

  function playing(id: string): StoredMedia {
    const item = library.get(id)
    if (item.kind !== 'video' || !(isShowing(item.name) || isStaged(id))) throw new ServiceError('conflict', 'Video này chưa chiếu. Bấm tên nó ở danh sách nguồn để chiếu.')
    return item
  }
  const within = (atMs: number, totalMs: number | null) => (totalMs ? Math.min(atMs, Math.max(0, totalMs - END_MARGIN_MS)) : atMs)

  return {
    of: ({ id, name }: StoredMedia): MediaPlay | null => (isStaged(id) ? stage.clock.play() : plays.of(name)),

    async control(id: string, action: MediaAction): Promise<void> {
      const { name } = playing(id)
      if (currentScene()) await obs.act(name, action)
      stage.clock.act(action)
      if (currentScene()) await plays.poll()
      onChange()
    },
    /** Kéo thanh thời gian. OBS không tua được video đã hết: chiếu lại rồi mới tua. */
    async seek(id: string, atMs: number): Promise<void> {
      const { name } = playing(id)
      const play = currentScene() ? await obs.status(name) : stage.clock.play()
      const target = within(atMs, play?.totalMs ?? null)
      if (play?.state === 'ended') {
        if (currentScene()) await obs.act(name, 'restart')
        stage.clock.act('restart')
      }
      if (currentScene()) await obs.seek(name, target)
      stage.clock.seek(target)
      if (currentScene()) await plays.poll()
      onChange()
    },
    /** OBS vừa chiếu file đã để sẵn: chạy tiếp đúng chỗ của lúc chưa mở OBS (`before`). */
    async resume(name: string, before: MediaPlay | null): Promise<void> {
      if (!before?.totalMs || before.leftMs === null) return
      const atMs = within(before.totalMs - before.leftMs, before.totalMs)
      await obs.seek(name, atMs)
      stage.clock.seek(atMs)
      if (before.state !== 'paused') return
      await obs.act(name, 'pause')
      stage.clock.act('pause')
    },
  }
}
