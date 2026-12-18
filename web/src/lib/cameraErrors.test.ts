import { describe, expect, it } from 'vitest'
import { describeMediaError, describeSendError } from './cameraErrors'
import { WhipError } from './whipPublisher'

describe('cameraErrors', () => {
  it('chưa cho phép camera chỉ cách bật', () => {
    const error = Object.assign(new Error('x'), { name: 'NotAllowedError' })
    expect(describeMediaError(error)).toContain('ổ khoá')
  })
  it('camera bận chỉ cách xử lý', () => {
    expect(describeMediaError(Object.assign(new Error('x'), { name: 'NotReadableError' }))).toContain('Tắt ứng dụng')
  })
  it('lỗi gửi: ưu tiên câu của máy chủ', () => {
    expect(describeSendError(new WhipError(404, 'Link sai'))).toBe('Link sai')
    expect(describeSendError(new Error('network'))).toContain('wifi')
  })
})
