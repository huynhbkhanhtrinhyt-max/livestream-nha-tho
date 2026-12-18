import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildAltNames, certCoversIps, loadOrCreateCert } from './tlsCert'

describe('tlsCert', () => {
  it('buildAltNames có localhost, 127.0.0.1 và IP LAN, không trùng', () => {
    expect(buildAltNames(['192.168.1.10', '127.0.0.1'])).toEqual([
      { type: 2, value: 'localhost' },
      { type: 7, ip: '127.0.0.1' },
      { type: 7, ip: '192.168.1.10' },
    ])
  })

  it('tạo chứng chỉ có đúng SAN, dùng lại khi IP cũ, tạo lại khi đổi IP', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'tls-'))
    try {
      const first = await loadOrCreateCert({ dir, ips: ['192.168.1.10'] })
      expect(certCoversIps(first.cert, ['192.168.1.10'])).toBe(true)
      expect(certCoversIps(first.cert, ['192.168.1.99'])).toBe(false)
      const again = await loadOrCreateCert({ dir, ips: ['192.168.1.10'] })
      expect(again.cert).toBe(first.cert)
      const changed = await loadOrCreateCert({ dir, ips: ['192.168.1.99'] })
      expect(changed.cert).not.toBe(first.cert)
      expect(certCoversIps(changed.cert, ['192.168.1.99'])).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
