import { describe, expect, it } from 'vitest'
import { isServerUrl, parsePastedKey, streamKeyProblem } from './streamKeyInput'

// Key giả (có dấu chấm để không trùng mẫu quét bí mật trước khi push).
describe('streamKeyInput', () => {
  it('dán chỉ khoá: giữ nguyên, bỏ khoảng trắng 2 đầu', () => {
    expect(parsePastedKey('  gia.khoa.yt  ')).toEqual({ key: 'gia.khoa.yt' })
  })

  it('dán cả địa chỉ: tự tách máy chủ và khoá', () => {
    expect(parsePastedKey('rtmps://live-api-s.facebook.com:443/rtmp/FB.gia.khoa')).toEqual({
      server: 'rtmps://live-api-s.facebook.com:443/rtmp',
      key: 'FB.gia.khoa',
    })
  })

  it('báo lỗi khoá ngắn hoặc có dấu cách', () => {
    expect(streamKeyProblem('ab')).toContain('quá ngắn')
    expect(streamKeyProblem('gia khoa')).toContain('dấu cách')
    expect(streamKeyProblem('gia.khoa.yt')).toBeNull()
  })

  it('máy chủ phải là rtmp:// hoặc rtmps://', () => {
    expect(isServerUrl('rtmp://a.rtmp.youtube.com/live2')).toBe(true)
    expect(isServerUrl('https://youtube.com')).toBe(false)
    expect(isServerUrl('rtmps://live-api-s.facebook.com:443/rtmp')).toBe(true)
    expect(isServerUrl('rtmp://a.rtmp.youtube.com/live2/gia.khoa.yt')).toBe(false)
  })
})
