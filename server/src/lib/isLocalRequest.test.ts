import type { NetworkInterfaceInfo } from 'node:os'
import { describe, expect, it } from 'vitest'
import { isLocalAddress, normalizeIp } from './isLocalRequest'

const nic = (address: string, family: 'IPv4' | 'IPv6' = 'IPv4') =>
  ({ address, family, internal: false, netmask: '', mac: '', cidr: null }) as NetworkInterfaceInfo
const interfaces = { Ethernet: [nic('192.168.1.10'), nic('fe80::1', 'IPv6')] }

describe('isLocalAddress', () => {
  it('loopback là máy chính', () => {
    expect(isLocalAddress('127.0.0.1', interfaces)).toBe(true)
    expect(isLocalAddress('::1', interfaces)).toBe(true)
    expect(isLocalAddress('::ffff:127.0.0.1', interfaces)).toBe(true)
  })

  it('IP mạng nội bộ của chính máy này là máy chính', () => {
    expect(isLocalAddress('::ffff:192.168.1.10', interfaces)).toBe(true)
  })

  it('máy khác trong mạng không phải máy chính', () => {
    expect(isLocalAddress('192.168.1.50', interfaces)).toBe(false)
    expect(isLocalAddress(undefined, interfaces)).toBe(false)
  })

  it('normalizeIp bỏ tiền tố ::ffff:', () => {
    expect(normalizeIp('::ffff:10.0.0.5')).toBe('10.0.0.5')
    expect(normalizeIp('fe80::1')).toBe('fe80::1')
  })
})
