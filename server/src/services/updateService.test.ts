import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createUpdateService, formatVersion } from './updateService'

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** git giả: trả theo lệnh con (log, rev-parse, fetch, rev-list). */
function fakeGit(answers: Partial<Record<string, string | Error>>) {
  return vi.fn(async (args: string[]) => {
    const answer = answers[args[0]]
    if (answer instanceof Error) throw answer
    return answer ?? ''
  })
}

const MAIN = { log: '2026-12-19T08:30:00+07:00|e748ba9', 'rev-parse': 'main', fetch: '', 'rev-list': '3' }

describe('formatVersion', () => {
  it('đổi ngày ISO + mã thành dd/mm/yyyy (mã)', () => {
    expect(formatVersion('2026-12-19T08:30:00+07:00|e748ba9')).toBe('19/12/2026 (e748ba9)')
  })
  it('chuỗi lạ thì giữ nguyên', () => {
    expect(formatVersion('abc')).toBe('abc')
    expect(formatVersion('')).toBe('không rõ')
  })
})

describe('updateService.check', () => {
  it('nhánh main: trả số thay đổi mới', async () => {
    const update = createUpdateService({ git: fakeGit(MAIN), isStreaming: () => false, launchUpdater: vi.fn() })
    expect(await update.check()).toEqual({ currentVersion: '19/12/2026 (e748ba9)', newChanges: 3, message: null })
    expect(update.knownVersion()).toBe('19/12/2026 (e748ba9)')
  })

  it('không phải nhánh main: không tự cập nhật', async () => {
    const update = createUpdateService({ git: fakeGit({ ...MAIN, 'rev-parse': 'dev' }), isStreaming: () => false, launchUpdater: vi.fn() })
    const info = await update.check()
    expect(info.newChanges).toBeNull()
    expect(info.message).toContain('dev')
  })

  it('không hỏi được GitHub: báo kiểm internet', async () => {
    const update = createUpdateService({ git: fakeGit({ ...MAIN, fetch: new Error('offline') }), isStreaming: () => false, launchUpdater: vi.fn() })
    const info = await update.check()
    expect(info.newChanges).toBeNull()
    expect(info.message).toContain('internet')
  })
})

describe('updateService.start', () => {
  it('đang phát thì từ chối, không mở cửa sổ cập nhật', async () => {
    const launchUpdater = vi.fn()
    const update = createUpdateService({ git: fakeGit(MAIN), isStreaming: () => true, launchUpdater })
    await expect(update.start()).rejects.toThrow('DỪNG PHÁT')
    expect(launchUpdater).not.toHaveBeenCalled()
  })

  it('đã là bản mới nhất thì từ chối', async () => {
    const launchUpdater = vi.fn()
    const update = createUpdateService({ git: fakeGit({ ...MAIN, 'rev-list': '0' }), isStreaming: () => false, launchUpdater })
    await expect(update.start()).rejects.toThrow('bản mới nhất')
    expect(launchUpdater).not.toHaveBeenCalled()
  })

  it('có bản mới: mở cửa sổ cập nhật đúng 1 lần', async () => {
    const launchUpdater = vi.fn()
    const update = createUpdateService({ git: fakeGit(MAIN), isStreaming: () => false, launchUpdater })
    await update.start()
    expect(launchUpdater).toHaveBeenCalledTimes(1)
    await expect(update.start()).rejects.toThrow('Đang cập nhật rồi')
  })

  it('không mở được cửa sổ: báo dùng biểu tượng trên Desktop, bấm lại được', async () => {
    const launchUpdater = vi.fn(() => {
      throw new Error('spawn lỗi')
    })
    const update = createUpdateService({ git: fakeGit(MAIN), isStreaming: () => false, launchUpdater })
    await expect(update.start()).rejects.toThrow('CẬP NHẬT PHẦN MỀM')
    await expect(update.start()).rejects.toThrow('CẬP NHẬT PHẦN MỀM')
  })
})
