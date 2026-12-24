import { beforeEach, describe, expect, it, vi } from 'vitest'
import { boxTransform } from './hdmiLayout'
import { pinToCanvas } from './obsPin'

const HD = { width: 1920, height: 1080 }
const target = { sceneName: 'Scene', sourceName: 'Lời bài hát (tự động)', canvas: HD }
const FIT = { ...boxTransform({ x: 0, y: 0, ...HD }), width: 1920, height: 1080 }

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

function fakeObs(transform: Record<string, unknown>) {
  return vi.fn(async (type: string, _data?: Record<string, unknown>): Promise<unknown> => {
    if (type === 'GetSceneItemId') return { sceneItemId: 7 }
    if (type === 'GetSceneItemTransform') return { sceneItemTransform: transform }
    return {}
  })
}
const sent = (request: ReturnType<typeof fakeObs>) => request.mock.calls.map(([type]) => type)

describe('pinToCanvas', () => {
  it('lớp bị kéo lệch (số đọc từ OBS máy Daniel 24/12): đặt lại phủ kín khung rồi khoá', async () => {
    const request = fakeObs({ ...FIT, positionX: 55, positionY: -96, boundsType: 'OBS_BOUNDS_NONE', boundsWidth: 0, boundsHeight: 0 })
    await pinToCanvas(request, target)
    expect(request).toHaveBeenCalledWith('SetSceneItemTransform', {
      sceneName: 'Scene',
      sceneItemId: 7,
      sceneItemTransform: expect.objectContaining({ positionX: 0, positionY: 0, boundsWidth: 1920, boundsHeight: 1080 }),
    })
    expect(request).toHaveBeenLastCalledWith('SetSceneItemLocked', { sceneName: 'Scene', sceneItemId: 7, sceneItemLocked: true })
  })

  it('đang vừa khung: không đụng vị trí, chỉ khoá', async () => {
    const request = fakeObs(FIT)
    await pinToCanvas(request, target)
    expect(sent(request)).toEqual(['GetSceneItemId', 'GetSceneItemTransform', 'SetSceneItemLocked'])
  })

  it('OBS từ chối: chỉ ghi nhật ký, không ném lỗi', async () => {
    const request = vi.fn(async () => {
      throw new Error('OBS bận')
    })
    await expect(pinToCanvas(request, target)).resolves.toBeUndefined()
  })
})
