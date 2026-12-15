import { describe, expect, it } from 'vitest'
import { EnvError, parseEnv } from './env'

describe('parseEnv', () => {
  it('giá trị trống dùng mặc định', () => {
    const env = parseEnv({ PORT: '', CONTROL_PIN: '', LAN_IP: '  ', STANDBY_TEXT: '' })
    expect(env.PORT).toBe(80)
    expect(env.CONTROL_PIN).toBeUndefined()
    expect(env.LAN_IP).toBeUndefined()
    expect(env.STANDBY_TEXT).toBe('Chương trình sắp bắt đầu')
    expect(env.MEDIAMTX_API).toBe('http://127.0.0.1:9997')
    expect(env.OBS_PATH).toBe('C:\\Program Files\\obs-studio\\bin\\64bit\\obs64.exe')
  })

  it('đọc đúng giá trị đã đặt (PIN giả, không phải PIN thật)', () => {
    const env = parseEnv({ PORT: '3000', CONTROL_PIN: '5678', LAN_IP: '192.168.1.10', FB_RTMP_URL: 'rtmps://example/x' })
    expect(env.PORT).toBe(3000)
    expect(env.CONTROL_PIN).toBe('5678')
    expect(env.LAN_IP).toBe('192.168.1.10')
    expect(env.FB_RTMP_URL).toBe('rtmps://example/x')
  })

  it('báo lỗi tiếng Việt khi PIN hoặc IP sai', () => {
    try {
      parseEnv({ CONTROL_PIN: '12ab', LAN_IP: '192.168.1' })
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(EnvError)
      const problems = (error as EnvError).problems.join('\n')
      expect(problems).toContain('CONTROL_PIN: phải là 4–8 chữ số')
      expect(problems).toContain('LAN_IP: phải là địa chỉ IPv4')
    }
  })

  it('cổng ngoài khoảng 1–65535 bị từ chối', () => {
    expect(() => parseEnv({ PORT: '70000' })).toThrow(EnvError)
  })
})
