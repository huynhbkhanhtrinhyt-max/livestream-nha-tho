import { describe, expect, it, vi } from 'vitest'
import type { MediaPlay } from '../../../../shared/protocol'
import type { StoredMedia } from './mediaLibrary'
import { createMediaPlays, playAfter } from './mediaPlays'

const play = (leftMs: number, state: MediaPlay['state'] = 'playing'): MediaPlay => ({ state, leftMs, totalMs: 30_000 })

describe('video tới đâu', () => {
  it('cộng thêm thời gian từ lần hỏi OBS gần nhất, thanh thời gian không giật lui', async () => {
    let time = 0
    const video = { name: 'Nền.mp4', kind: 'video', loop: true } as StoredMedia
    const plays = createMediaPlays({ list: () => [video], isShowing: () => true, status: vi.fn(async () => play(10_000)), onChange: vi.fn(), now: () => time })
    await plays.poll()
    time = 900
    expect(plays.of(video)).toEqual(play(9_100))
  })

  it('hết giờ: video lặp vòng lại từ đầu, video thường dừng ở 0; tạm dừng thì đứng yên', () => {
    expect(playAfter(play(500), true, 800)).toEqual(play(29_700))
    expect(playAfter(play(500), false, 800)).toEqual(play(0))
    expect(playAfter(play(500, 'paused'), true, 800)).toEqual(play(500, 'paused'))
  })
})
