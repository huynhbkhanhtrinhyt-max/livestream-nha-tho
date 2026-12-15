import type { NetworkInterfaceInfo } from 'node:os'
import { describe, expect, it } from 'vitest'
import { buildLanUrl, pickLanIp } from './lanAddress'

const v4 = (address: string, internal = false): NetworkInterfaceInfo => ({
  address,
  netmask: '255.255.255.0',
  family: 'IPv4',
  mac: '00:00:00:00:00:00',
  internal,
  cidr: `${address}/24`,
})

const v6: NetworkInterfaceInfo = {
  address: 'fe80::1',
  netmask: 'ffff:ffff:ffff:ffff::',
  family: 'IPv6',
  mac: '00:00:00:00:00:00',
  internal: false,
  cidr: 'fe80::1/64',
  scopeid: 1,
}

describe('pickLanIp', () => {
  it('chọn IPv4 mạng nội bộ, bỏ loopback và IPv6', () => {
    expect(pickLanIp({ 'Loopback Pseudo-Interface 1': [v4('127.0.0.1', true)], Ethernet: [v6, v4('192.168.1.10')] })).toBe(
      '192.168.1.10',
    )
  })

  it('bỏ card ảo (Hyper-V, WSL, VirtualBox, VMware)', () => {
    expect(
      pickLanIp({
        'vEthernet (WSL)': [v4('172.22.80.1')],
        'VirtualBox Host-Only Network': [v4('192.168.56.1')],
        'Wi-Fi': [v4('10.0.0.25')],
      }),
    ).toBe('10.0.0.25')
  })

  it('ưu tiên 192.168.x.x trước 10.x và 172.16–31.x', () => {
    expect(pickLanIp({ A: [v4('172.16.0.5')], B: [v4('10.1.1.1')], C: [v4('192.168.0.7')] })).toBe('192.168.0.7')
  })

  it('bỏ IP công cộng; không có IP nội bộ thì trả null', () => {
    expect(pickLanIp({ Ethernet: [v4('8.8.8.8'), v4('172.32.0.1')] })).toBeNull()
    expect(pickLanIp({})).toBeNull()
  })
})

describe('buildLanUrl', () => {
  it('cổng 80 thì không ghi cổng', () => {
    expect(buildLanUrl('192.168.1.10', 80)).toBe('http://192.168.1.10')
  })

  it('cổng khác 80 thì thêm cổng; không có IP thì dùng localhost', () => {
    expect(buildLanUrl('192.168.1.10', 3000)).toBe('http://192.168.1.10:3000')
    expect(buildLanUrl(null, 80)).toBe('http://localhost')
  })
})
