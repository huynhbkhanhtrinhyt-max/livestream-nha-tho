import { describe, expect, it } from 'vitest'
import path from 'node:path'
import { CHROME_LIVE_FLAGS, chromeCandidates, findChrome, isProfileInUse } from './chrome'

const ENV = { ProgramFiles: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local' }

describe('chrome', () => {
  it('tìm Chrome cài cho cả máy trước, rồi tới cài riêng 1 tài khoản', () => {
    expect(chromeCandidates(ENV)).toHaveLength(3)
    const userOnly = chromeCandidates(ENV)[2]
    expect(findChrome(ENV, (file) => file === userOnly)).toBe(userOnly)
    expect(findChrome(ENV, () => false)).toBeNull()
  })

  it('tắt chế độ ngừng vẽ khi bị che (nguyên nhân YouTube đứng hình trong OBS)', () => {
    expect(CHROME_LIVE_FLAGS).toContain('--disable-features=CalculateNativeWinOcclusion')
    expect(CHROME_LIVE_FLAGS).toContain('--disable-backgrounding-occluded-windows')
  })

  it('biết Chrome cho live còn mở không theo lockfile của hồ sơ riêng', () => {
    const lock = path.join('data', 'chrome-live', 'lockfile')
    expect(isProfileInUse(path.join('data', 'chrome-live'), (file) => file === lock)).toBe(true)
    expect(isProfileInUse(path.join('data', 'chrome-live'), () => false)).toBe(false)
  })
})
