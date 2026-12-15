import type { DeviceService } from './types'

export const mockDeviceService: DeviceService = {
  async report() {
    await new Promise((resolve) => setTimeout(resolve, 300))
  },
}
