import { describe, expect, it } from 'vitest'
import { lanCandidates, scanHosts } from './freeshowScanner'

describe('lanCandidates', () => {
  it('127.0.0.1 cộng 253 IP cùng dải, bỏ IP của máy này', () => {
    const list = lanCandidates('192.168.1.20')
    expect(list[0]).toBe('127.0.0.1')
    expect(list).toHaveLength(1 + 253)
    expect(list).toContain('192.168.1.1')
    expect(list).toContain('192.168.1.254')
    expect(list).not.toContain('192.168.1.20')
    expect(list).not.toContain('192.168.1.0')
  })

  it('không có IP LAN hoặc IP lạ thì chỉ máy chính', () => {
    expect(lanCandidates(null)).toEqual(['127.0.0.1'])
    expect(lanCandidates('abc')).toEqual(['127.0.0.1'])
  })
})

describe('scanHosts', () => {
  it('trả các IP mở cổng, giữ thứ tự, và không vượt số luồng', async () => {
    const ips = Array.from({ length: 20 }, (_, i) => `10.0.0.${i + 1}`)
    let running = 0
    let peak = 0
    const probe = async (ip: string): Promise<boolean> => {
      running++
      peak = Math.max(peak, running)
      await new Promise((r) => setTimeout(r, 1))
      running--
      if (ip === 'err') throw new Error('x')
      return ip === '10.0.0.3' || ip === '10.0.0.15'
    }
    expect(await scanHosts(ips, { probe, concurrency: 4 })).toEqual(['10.0.0.3', '10.0.0.15'])
    expect(peak).toBeLessThanOrEqual(4)
  })

  it('probe ném lỗi thì bỏ qua IP đó', async () => {
    const probe = async (ip: string): Promise<boolean> => {
      if (ip === 'a') throw new Error('x')
      return true
    }
    expect(await scanHosts(['a', 'b'], { probe })).toEqual(['b'])
  })

  it('danh sách rỗng', async () => {
    expect(await scanHosts([])).toEqual([])
  })
})
