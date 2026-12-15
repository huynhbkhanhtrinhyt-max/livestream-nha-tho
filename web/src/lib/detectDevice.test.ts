import { describe, expect, it } from 'vitest'
import { choosePlayback, detectDevice, detectKind, guessDeviceName } from './detectDevice'

const UA = {
  samsung:
    'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.5 TV Safari/537.36',
  lg: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.36 WebAppManager',
  fire: 'Mozilla/5.0 (Linux; Android 9; AFTMM Build/PS7233) AppleWebKit/537.36 (KHTML, like Gecko) Silk/96.2.6 like Chrome/96.0.4664.92 Safari/537.36',
  androidTv:
    'Mozilla/5.0 (Linux; Android 11; BRAVIA 4K UR3 Build/RTT2.220119.001) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/99.0.4844.88 Safari/537.36',
  phone:
    'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
}

describe('detectKind', () => {
  it('nhận ra Samsung Tizen trước cả chữ SMART-TV', () => {
    expect(detectKind(UA.samsung)).toEqual({ kind: 'samsung-tizen', label: 'Samsung TV' })
  })
  it('nhận ra LG webOS', () => expect(detectKind(UA.lg).kind).toBe('lg-webos'))
  it('nhận ra Fire TV trước Android', () => expect(detectKind(UA.fire).kind).toBe('fire-tv'))
  it('nhận ra Android TV (Sony BRAVIA)', () => expect(detectKind(UA.androidTv).kind).toBe('android-tv'))
  it('điện thoại Android và iPhone là mobile', () => {
    expect(detectKind(UA.phone).kind).toBe('mobile')
    expect(detectKind(UA.iphone).kind).toBe('mobile')
  })
  it('máy Windows là desktop', () => {
    expect(detectKind(UA.windows)).toEqual({ kind: 'desktop', label: 'Máy tính' })
  })
})

describe('choosePlayback', () => {
  it('ưu tiên WebRTC', () => {
    expect(choosePlayback({ webrtc: true, hlsNative: true, mse: true })).toBe('webrtc')
  })
  it('không có WebRTC thì dùng HLS', () => {
    expect(choosePlayback({ webrtc: false, hlsNative: false, mse: true })).toBe('hls')
    expect(choosePlayback({ webrtc: false, hlsNative: true, mse: false })).toBe('hls')
  })
  it('không có gì thì báo không xem được', () => {
    expect(choosePlayback({ webrtc: false, hlsNative: false, mse: false })).toBe('none')
  })
})

describe('detectDevice', () => {
  it('cắt UA dài còn 300 ký tự', () => {
    const info = detectDevice('x'.repeat(500), { webrtc: true, hlsNative: false, mse: true }, '1920x1080')
    expect(info.ua).toHaveLength(300)
    expect(info.screen).toBe('1920x1080')
  })
})

describe('guessDeviceName', () => {
  it('đặt tên dễ hiểu', () => {
    expect(guessDeviceName(UA.windows)).toBe('Máy tính Windows')
    expect(guessDeviceName(UA.iphone)).toBe('iPhone')
    expect(guessDeviceName(UA.phone)).toBe('Điện thoại Android')
  })
})
