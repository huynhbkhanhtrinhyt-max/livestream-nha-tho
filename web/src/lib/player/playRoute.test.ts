import { describe, expect, it } from 'vitest'
import { initialRoute, isOldLg, nextRoute } from './playRoute'

const LG_2021 = 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.79 Safari/537.36'
const LG_2021_UPDATED = 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.36'
const LG_2024 = 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.5359.211 Safari/537.36'
const SAMSUNG = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36'
const LAPTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const ALL = { webrtc: true, mse: true, hlsNative: true }

describe('playRoute', () => {
  it('nhận ra TV LG đời cũ (WebRTC chỉ có tiếng), không đụng tới máy khác', () => {
    expect(isOldLg(LG_2021)).toBe(true)
    expect(isOldLg(LG_2021_UPDATED)).toBe(true)
    expect([LG_2024, SAMSUNG, LAPTOP].map(isOldLg)).toEqual([false, false, false])
  })

  it('mở trang: TV LG đời cũ vào thẳng cách dự phòng, máy khác vẫn xem nhanh', () => {
    expect(initialRoute(ALL, LG_2021, '', null)).toBe('hls')
    for (const ua of [LG_2024, SAMSUNG, LAPTOP]) expect(initialRoute(ALL, ua, '', null)).toBe('webrtc')
  })

  it('TV đã nhớ cách phát ra hình thì dùng lại; ?mode= ép được cả hai chiều', () => {
    expect(initialRoute(ALL, SAMSUNG, '', 'hls')).toBe('hls')
    expect(initialRoute(ALL, LG_2021, '', 'hls-native')).toBe('hls-native')
    expect(initialRoute(ALL, LG_2021, '?mode=webrtc', 'hls')).toBe('webrtc')
    expect(initialRoute(ALL, LAPTOP, '?mode=hls', null)).toBe('hls')
  })

  it('máy thiếu tính năng: chọn cách còn lại, không có gì thì null', () => {
    expect(initialRoute({ webrtc: false, mse: true, hlsNative: false }, SAMSUNG, '', null)).toBe('hls')
    expect(initialRoute({ webrtc: false, mse: false, hlsNative: true }, SAMSUNG, '', 'hls')).toBe('hls-native')
    expect(initialRoute({ webrtc: false, mse: false, hlsNative: false }, SAMSUNG, '', null)).toBeNull()
    expect(initialRoute({ webrtc: true, mse: false, hlsNative: false }, LG_2021, '', null)).toBe('webrtc')
  })

  it('không ra hình: WebRTC → HLS → HLS có sẵn của TV → hết cách', () => {
    expect(nextRoute('webrtc', ALL)).toBe('hls')
    expect(nextRoute('hls', ALL)).toBe('hls-native')
    expect(nextRoute('hls-native', ALL)).toBeNull()
    expect(nextRoute('webrtc', { mse: false, hlsNative: true })).toBe('hls-native')
    expect(nextRoute('hls', { mse: true, hlsNative: false })).toBeNull()
  })
})
