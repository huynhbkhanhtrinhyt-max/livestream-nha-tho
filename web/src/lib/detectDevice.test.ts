import { describe, expect, it } from 'vitest'
import { choosePlayback, detectDevice, detectKind, guessDeviceName, isTvKind } from './detectDevice'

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
  it('TV TCL (BrowseHere) giả làm iPad / điện thoại Android vẫn nhận ra là TV; điện thoại thật thì không nhầm', () => {
    const fakeIpad = 'Mozilla/5.0 (iPad; CPU OS 13_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 tclwebkit1.0.2'
    expect(detectKind(fakeIpad)).toEqual({ kind: 'smart-tv', label: 'TV TCL' })
    const fakePhone = 'Mozilla/5.0 (Linux; Android 11; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
    expect(detectKind(fakePhone, 0).kind).toBe('smart-tv')
    expect(detectKind(fakePhone, 5).kind).toBe('mobile')
    expect(detectKind(fakePhone).kind).toBe('mobile') // không biết có cảm ứng không: giữ như cũ
    expect(detectKind(UA.windows, 0).kind).toBe('desktop')
    expect(guessDeviceName(fakePhone, 0)).toBe('Smart TV')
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

const android = (model: string, mobile = true) =>
  `Mozilla/5.0 (Linux; Android 14; ${model}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 ${mobile ? 'Mobile ' : ''}Safari/537.36`

describe('isTvKind', () => {
  it('chỉ các loại TV là true', () => {
    expect(isTvKind('samsung-tizen')).toBe(true)
    expect(isTvKind('lg-webos')).toBe(true)
    expect(isTvKind('fire-tv')).toBe(true)
    expect(isTvKind('android-tv')).toBe(true)
    expect(isTvKind('smart-tv')).toBe(true)
    expect(isTvKind('mobile')).toBe(false)
    expect(isTvKind('desktop')).toBe(false)
  })
})

describe('guessDeviceName', () => {
  it('TV', () => {
    expect(guessDeviceName(UA.samsung)).toBe('Samsung TV')
    expect(guessDeviceName(UA.lg)).toBe('LG TV')
    expect(guessDeviceName(UA.fire)).toBe('Fire TV')
    expect(guessDeviceName(UA.androidTv)).toBe('Android TV')
    expect(guessDeviceName('Mozilla/5.0 (SMART-TV; Linux)')).toBe('Smart TV')
  })
  it('iPhone và iPad (kể cả iPadOS báo Macintosh)', () => {
    expect(guessDeviceName(UA.iphone)).toBe('iPhone')
    expect(guessDeviceName('Mozilla/5.0 (iPad; CPU OS 17_1 like Mac OS X)')).toBe('iPad')
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.1 Safari/605.1.15'
    expect(guessDeviceName(mac, 5)).toBe('iPad')
    expect(guessDeviceName(mac, 0)).toBe('Máy Mac')
  })
  it('Android theo mã máy', () => {
    expect(guessDeviceName(UA.phone)).toBe('Điện thoại Samsung')
    expect(guessDeviceName(android('SM-X710', false))).toBe('Máy tính bảng Samsung')
    expect(guessDeviceName(android('Redmi Note 12'))).toBe('Điện thoại Xiaomi')
    expect(guessDeviceName(android('M2101K9AG'))).toBe('Điện thoại Xiaomi')
    expect(guessDeviceName(android('2201117TG'))).toBe('Điện thoại Xiaomi')
    expect(guessDeviceName(android('CPH2387'))).toBe('Điện thoại OPPO')
    expect(guessDeviceName(android('V2250'))).toBe('Điện thoại vivo')
    expect(guessDeviceName(android('RMX3630'))).toBe('Điện thoại realme')
    expect(guessDeviceName(android('HUAWEI P30'))).toBe('Điện thoại Huawei/Honor')
    expect(guessDeviceName(android('Nokia G21'))).toBe('Điện thoại Nokia')
  })
  it('Android giấu mã máy (K)', () => {
    expect(guessDeviceName(android('K'))).toBe('Điện thoại Android')
    expect(guessDeviceName(android('K', false))).toBe('Máy tính bảng Android')
  })
  it('máy tính', () => {
    expect(guessDeviceName(UA.windows)).toBe('Máy tính Windows')
    expect(guessDeviceName('Mozilla/5.0 (X11; Linux x86_64) Chrome/120')).toBe('Máy tính Linux')
    expect(guessDeviceName('curl/8')).toBe('Thiết bị khác')
  })
})
