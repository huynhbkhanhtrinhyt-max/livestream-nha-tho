import { describe, expect, it } from 'vitest'
import { lanCandidates, parseArpTable, scanHosts } from './freeshowScanner'

describe('lanCandidates', () => {
  it('127.0.0.1 cộng 253 IP cùng dải, bỏ IP của máy này', () => {
    const list = lanCandidates(['192.168.1.20'])
    expect(list[0]).toBe('127.0.0.1')
    expect(list).toHaveLength(1 + 253)
    expect(list).toContain('192.168.1.1')
    expect(list).toContain('192.168.1.254')
    expect(list).not.toContain('192.168.1.20')
    expect(list).not.toContain('192.168.1.0')
  })

  it('wifi và dây mạng khác dải: dò cả 2 dải, bỏ mọi IP của máy này', () => {
    const list = lanCandidates(['192.168.1.105', '192.168.0.7'])
    expect(list).toHaveLength(1 + 253 + 253)
    expect(list).toContain('192.168.0.50')
    expect(list).not.toContain('192.168.0.7')
    expect(list).not.toContain('192.168.1.105')
  })

  it('169.254.x.x (cắm dây thẳng 2 máy) không dò cả dải, chỉ lấy hàng xóm ARP, bỏ trùng', () => {
    const list = lanCandidates(['169.254.10.2'], ['169.254.88.9', '127.0.0.1', '169.254.10.2'])
    expect(list).toEqual(['127.0.0.1', '169.254.88.9'])
  })

  it('không có IP LAN hoặc IP lạ thì chỉ máy chính', () => {
    expect(lanCandidates([])).toEqual(['127.0.0.1'])
    expect(lanCandidates(['abc'])).toEqual(['127.0.0.1'])
  })
})

describe('parseArpTable', () => {
  it('lấy IP có MAC thật, bỏ quảng bá/multicast, không phụ thuộc chữ dynamic', () => {
    const out = [
      'Interface: 192.168.1.105 --- 0x5',
      '  Internet Address      Physical Address      Type',
      '  192.168.1.1           a0-b1-c2-d3-e4-f5     dynamic',
      '  192.168.1.99          58-6c-25-7e-6b-61     động',
      '  192.168.1.255         ff-ff-ff-ff-ff-ff     static',
      '  224.0.0.22            01-00-5e-00-00-16     static',
      'Interface: 169.254.10.2 --- 0x9',
      '  169.254.88.9          11-22-33-44-55-66     dynamic',
    ].join('\r\n')
    expect(parseArpTable(out)).toEqual(['192.168.1.1', '192.168.1.99', '169.254.88.9'])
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
