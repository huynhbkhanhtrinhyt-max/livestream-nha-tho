import { describe, expect, it } from 'vitest'
import { DEFAULT_STANDBY_LOOK, STANDBY_VIDEO_MAX_BYTES, type StandbyState } from '@shared/protocol'
import { backgroundKind, DEFAULT_DRAFT, draftContent, draftOf, isVideoFile, videoProblem } from './standbyDraft'

const state: StandbyState = {
  look: { ...DEFAULT_STANDBY_LOOK, size: 'large' },
  image: '/api/standby-image?v=1',
  video: '/api/standby-video?v=1',
  logo: '/api/standby-logo?v=1',
  job: { state: 'idle', percent: 0, error: null },
}
const file = { name: 'a.mp4', type: 'video/mp4', size: 10 } as File

describe('standbyDraft', () => {
  it('chưa sửa gì → xem thử y như TV đang có', () => {
    const { job: _job, ...content } = state
    expect(draftContent(state, draftOf(state))).toEqual(content)
    expect(backgroundKind(state, { kind: 'keep' })).toBe('video')
  })
  it('chọn ảnh / video mới → thay nền cũ; về mặc định → bỏ hết', () => {
    const image = { kind: 'file' as const, file, url: 'blob:1', isVideo: false }
    expect(draftContent(state, { ...draftOf(state), background: image })).toMatchObject({ image: 'blob:1', video: null, logo: state.logo })
    expect(draftContent(state, { ...draftOf(state), background: { ...image, isVideo: true } })).toMatchObject({ image: null, video: 'blob:1' })
    expect(draftContent(state, DEFAULT_DRAFT)).toEqual({ look: DEFAULT_STANDBY_LOOK, image: null, video: null, logo: null })
  })
  it('nhận ra video kể cả khi Windows không báo loại', () => {
    expect(isVideoFile({ type: '', name: 'Nen.MKV' })).toBe(true)
    expect(isVideoFile({ type: 'image/png', name: 'a.png' })).toBe(false)
  })
  it('đang phát hoặc quá lớn thì báo trước khi gửi', () => {
    expect(videoProblem(file, true)).toMatch(/Đang phát sóng/)
    expect(videoProblem({ size: STANDBY_VIDEO_MAX_BYTES + 1 }, false)).toMatch(/quá lớn/)
    expect(videoProblem(file, false)).toBeNull()
  })
})
