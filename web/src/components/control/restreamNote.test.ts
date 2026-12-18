import { describe, expect, it } from 'vitest'
import type { RestreamStatus } from '@shared/protocol'
import { describeRestreamNote } from './restreamNote'

const status = (patch: Partial<RestreamStatus> = {}): RestreamStatus => ({
  configured: true,
  state: 'running',
  since: 1_000,
  lastError: null,
  ...patch,
})

describe('describeRestreamNote', () => {
  it('đang phát, internet tốt hoặc chưa rõ: không báo', () => {
    expect(describeRestreamNote(status(), 'ok')).toBeNull()
    expect(describeRestreamNote(status(), 'unknown')).toBeNull()
  })

  it('đang phát mà mất internet: đỏ, nói rõ Facebook/YouTube bị gián đoạn', () => {
    expect(describeRestreamNote(status(), 'down')).toMatchObject({ tone: 'lost' })
  })

  it('đang phát mà internet chậm: vàng Kết nối kém', () => {
    const note = describeRestreamNote(status(), 'slow')
    expect(note?.tone).toBe('weak')
    expect(note?.text).toContain('Kết nối kém')
  })

  it('không phát (hoặc đang thử lại, chưa có key): không báo thêm dòng này', () => {
    expect(describeRestreamNote(status({ state: 'stopped' }), 'down')).toBeNull()
    expect(describeRestreamNote(status({ state: 'retrying' }), 'down')).toBeNull()
    expect(describeRestreamNote(status({ configured: false }), 'down')).toBeNull()
  })
})
