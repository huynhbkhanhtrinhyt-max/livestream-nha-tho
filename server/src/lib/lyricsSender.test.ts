import { describe, expect, it } from 'vitest'
import { buildLyricsSenderCmd, isSafeServerUrl } from './lyricsSender'

describe('lyricsSender', () => {
  it('1 file .cmd đủ cả phần cửa sổ, đã điền địa chỉ, CRLF, không BOM', async () => {
    const cmd = await buildLyricsSenderCmd('http://192.168.1.10')
    expect(cmd.startsWith('<# : LIVE POWERPOINT')).toBe(true)
    expect(cmd).toContain("$Server = 'http://192.168.1.10'")
    expect(cmd).toContain('function Start-SenderWindow')
    expect(cmd).toContain('function Get-CurrentSlide')
    expect(cmd).not.toMatch(/__SERVER_URL__|__GHEP__|\uFEFF/)
    expect(cmd.replace(/\r\n/g, '')).not.toContain('\n')
  })

  it('địa chỉ lạ (chèn lệnh) bị từ chối', () => {
    expect(isSafeServerUrl('http://192.168.1.10:3000')).toBe(true)
    expect(isSafeServerUrl("http://a'; calc; '")).toBe(false)
  })
})
