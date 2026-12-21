import { describe, expect, it } from 'vitest'
import { CHROME_LIVE_FLAGS, chromeCandidates, findChrome } from './chrome'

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
})
