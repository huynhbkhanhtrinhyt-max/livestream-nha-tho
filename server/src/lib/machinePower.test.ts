import { describe, expect, it, vi } from 'vitest'
import { createMachinePower, rateMachine } from './machinePower'

describe('máy chính mạnh cỡ nào (31/12)', () => {
  it('máy thường giảm xuống Full HD; card rời được ghi tên trước card trong CPU', () => {
    expect(rateMachine(['Intel(R) UHD Graphics 630', 'NVIDIA GeForce GTX 1660 Ti'], 8, 15.9)).toEqual({ card: 'NVIDIA GeForce GTX 1660 Ti', threads: 8, ramGb: 16, videoHeight: 1080, strong: true })
    expect(rateMachine(['Intel(R) UHD Graphics 620'], 8, 7.8).videoHeight).toBe(1080)
  })

  it('máy yếu (ít luồng, ít RAM, không có card thật) giảm xuống 720p', () => {
    expect(rateMachine(['Intel(R) HD Graphics 520'], 4, 8).videoHeight).toBe(720)
    expect(rateMachine(['Intel(R) UHD Graphics 620'], 8, 3.9).videoHeight).toBe(720)
    expect(rateMachine(['Microsoft Basic Display Adapter', ''], 8, 16)).toMatchObject({ card: null, videoHeight: 720 })
  })

  it('không đọc được card: chưa biết, không đoán là máy yếu', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const machine = createMachinePower(async () => null)
    await machine.detect()
    expect(machine.get()).toBeNull()
  })
})
