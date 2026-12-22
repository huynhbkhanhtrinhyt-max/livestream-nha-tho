import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ObsClient } from './obsClient'
import { HDMI_BAND_SCENE, HDMI_PICTURE_SCENE } from './obsHdmi'
import { createRemovalWatch, REBUILD_DELAY_MS } from './obsHdmiWatch'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

/** Client OBS giả: giữ listener để bắn sự kiện. */
function setup() {
  const listeners = new Map<string, (data: unknown) => void>()
  const client = { on: (event: string, l: (data: unknown) => void) => void listeners.set(event, l) } as unknown as ObsClient
  const onRemoved = vi.fn()
  const watch = createRemovalWatch(new Set([HDMI_PICTURE_SCENE, HDMI_BAND_SCENE]), onRemoved)
  watch.attach(client)
  return { watch, onRemoved, fire: (event: string, data: unknown) => listeners.get(event)?.(data) }
}

describe('obsHdmiWatch (lớp HDMI bị xoá trong OBS, 22/12)', () => {
  it('lớp HDMI bị xoá khỏi cảnh: hết loạt sự kiện thì báo dựng lại đúng 1 lần', () => {
    const { onRemoved, fire } = setup()
    fire('SceneItemRemoved', { sceneName: 'Camera 1', sourceName: HDMI_PICTURE_SCENE, sceneItemId: 3 })
    fire('SceneItemRemoved', { sceneName: 'Camera 1', sourceName: HDMI_BAND_SCENE, sceneItemId: 4 })
    vi.advanceTimersByTime(REBUILD_DELAY_MS - 1)
    expect(onRemoved).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onRemoved).toHaveBeenCalledTimes(1)
  })

  it('cảnh phụ HDMI bị xoá: cũng báo dựng lại', () => {
    const { onRemoved, fire } = setup()
    fire('SceneRemoved', { sceneName: HDMI_PICTURE_SCENE, isGroup: false })
    vi.advanceTimersByTime(REBUILD_DELAY_MS)
    expect(onRemoved).toHaveBeenCalledTimes(1)
  })

  it('xoá nguồn / cảnh khác, dữ liệu lạ: không làm gì', () => {
    const { onRemoved, fire } = setup()
    fire('SceneItemRemoved', { sceneName: 'Camera 1', sourceName: 'Video Capture Device' })
    fire('InputRemoved', { inputName: 'Chrome cho live' })
    fire('SceneRemoved', { lạ: 1 })
    vi.advanceTimersByTime(REBUILD_DELAY_MS * 2)
    expect(onRemoved).not.toHaveBeenCalled()
  })

  it('mất OBS giữa chừng: huỷ hẹn dựng lại', () => {
    const { watch, onRemoved, fire } = setup()
    fire('SceneItemRemoved', { sceneName: 'Camera 1', sourceName: HDMI_PICTURE_SCENE })
    watch.cancel()
    vi.advanceTimersByTime(REBUILD_DELAY_MS * 2)
    expect(onRemoved).not.toHaveBeenCalled()
  })
})
