import { describe, expect, it } from 'vitest'
import { settingsViewSchema } from '@shared/protocol'
import { buildPatch, draftFrom, isUnsaved } from './settingsDraft'

const target = { server: 'rtmp://a.rtmp.youtube.com/live2', keyHint: null, fromEnv: false }
const view = settingsViewSchema.parse({ facebook: target, youtube: target, obsPassword: 'obs', transition: 'fade', autoOpenObs: false })

describe('hộp Cài đặt', () => {
  it('LƯU chỉ lo ô phải gõ, không gửi lại công tắc: công tắc gạt là lưu ngay (Daniel gặp 1/1/2027)', () => {
    const draft = draftFrom(view)
    expect(isUnsaved(view, draft)).toBe(false)
    const typed = { ...draft, obsPassword: 'mk-moi' }
    expect(isUnsaved(view, typed)).toBe(true)
    expect(buildPatch(view, typed)).toEqual({ patch: { obsPassword: 'mk-moi' } })
  })
})
