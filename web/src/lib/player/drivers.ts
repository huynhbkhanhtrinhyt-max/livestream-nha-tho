// Chọn driver theo cách phát + bản hình (dữ liệu giả thì luôn dùng mockDriver). Tách khỏi usePlayer.ts cho gọn.
import type { StreamVariant } from '@shared/protocol'
import { USE_MOCK } from '@/services/serviceFactory'
import { hlsDriver, hlsLowDriver, hlsNativeDriver } from './hlsDriver'
import { mockDriver } from './mockDriver'
import type { PlayRoute } from './playRoute'
import type { PlayerDriver } from './types'
import { whepDriver, whepLowDriver } from './whepDriver'

export function pickDriver(route: PlayRoute, variant: StreamVariant): PlayerDriver {
  if (USE_MOCK) return mockDriver
  if (route === 'hls-native') return hlsNativeDriver
  if (route === 'hls') return variant === 'low' ? hlsLowDriver : hlsDriver
  return variant === 'low' ? whepLowDriver : whepDriver
}
