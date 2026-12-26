import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFreeshowPlace, isOnMainScreen, moveOffScreen, OFF_SCREEN_X } from './freeshowPlace'

const FULL = { x: 0, y: 0, width: 1920, height: 1080 }
const output = (more: Record<string, unknown> = {}) => ({ enabled: true, name: 'Output 1', color: '#F0008C', bounds: FULL, screen: '123', ...more })
const settings = (outputs: Record<string, unknown>) => ({ language: 'en', ports: { stage: 5511 }, outputs }) as unknown as Parameters<typeof moveOffScreen>[0]

describe('chỗ đặt cửa sổ chiếu của FreeShow (máy 1 màn hình, 26/12)', () => {
  it('đặt ở màn hình chính thì bị chặn; ở chỗ máy chiếu, ngoài màn hình, đã khoá hoặc chỉ gửi qua mạng thì không', () => {
    expect(isOnMainScreen(settings({ a: output() }))).toBe(true)
    expect(isOnMainScreen(settings({ a: output({ bounds: { ...FULL, x: 1920 } }) }))).toBe(false)
    expect(isOnMainScreen(settings({ a: output({ bounds: { ...FULL, x: -1920 } }) }))).toBe(false)
    expect(isOnMainScreen(settings({ a: output({ bounds: { ...FULL, y: 1080 } }) }))).toBe(false)
    expect(isOnMainScreen(settings({ a: output({ boundsLocked: true }) }))).toBe(false)
    expect(isOnMainScreen(settings({ a: output({ invisible: true }), b: output({ enabled: false }) }))).toBe(false)
  })

  it('chỉ đổi chỗ đặt, giữ nguyên mọi cài đặt khác', () => {
    const before = settings({ a: output({ style: 'x' }), ndi: output({ invisible: true }) })
    const after = moveOffScreen(before)
    expect(after).toEqual({ ...before, outputs: { ...before.outputs, a: { ...before.outputs.a, bounds: { ...FULL, x: OFF_SCREEN_X }, screen: null, boundsLocked: false } } })
    expect(isOnMainScreen(after)).toBe(false)
  })

  it('2 cửa sổ chiếu, hoặc ép cỡ hình riêng: không tự chỉnh (cắm máy chiếu vào FreeShow sẽ không tự đưa sang)', () => {
    expect(() => moveOffScreen(settings({ a: output(), b: output() }))).toThrow(/Ctrl \+ O/)
    expect(() => moveOffScreen(settings({ a: output({ forcedResolution: { width: 1280, height: 720 } }) }))).toThrow(/Ctrl \+ O/)
  })
})

describe('nút [Chỉnh giúp FreeShow]', () => {
  let dir: string
  let file: string
  const running = { pid: 77, exe: 'C:\\FreeShow.exe' }
  const setup = (closes = true) => {
    let alive = true
    const app = {
      find: vi.fn(async () => running),
      // FreeShow ghi lại file lúc thoát: phần sửa phải dựa trên bản mới đó.
      close: vi.fn(async () => {
        if (!closes) return
        writeFileSync(file, JSON.stringify(settings({ a: output({ name: 'Vừa lưu' }) })))
        alive = false
      }),
      isRunning: vi.fn(() => alive),
      open: vi.fn(),
    }
    return { app, place: createFreeshowPlace({ file, backupDir: path.join(dir, 'cu'), app, closeWaitMs: 0 }) }
  }
  const saved = () => JSON.parse(readFileSync(file, 'utf8')) as ReturnType<typeof settings>

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    dir = mkdtempSync(path.join(os.tmpdir(), 'freeshow-place-'))
    file = path.join(dir, 'settings.json')
    writeFileSync(file, JSON.stringify(settings({ a: output() })))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('đóng FreeShow, giữ bản cũ, sửa trên bản FreeShow vừa lưu, mở lại', async () => {
    const { app, place } = setup()
    await place.check()
    expect(place.isBlocked()).toBe(true)
    await place.fix()
    expect(app.close).toHaveBeenCalledWith(77)
    expect(saved().outputs.a).toMatchObject({ name: 'Vừa lưu', bounds: { x: OFF_SCREEN_X, y: 0, width: 1920, height: 1080 } })
    expect(readdirSync(path.join(dir, 'cu'))).toHaveLength(1)
    expect(app.open).toHaveBeenCalledWith(running.exe)
    expect(place.isBlocked()).toBe(false)
  })

  it('FreeShow không chịu đóng (đang hỏi lưu bài): báo, không đụng vào file, không mở thêm', async () => {
    const { app, place } = setup(false)
    await expect(place.fix()).rejects.toThrow(/lưu bài/)
    expect(saved().outputs.a.bounds.x).toBe(0)
    expect(app.open).not.toHaveBeenCalled()
  })

  it('cài đặt kiểu riêng hoặc không đọc được: báo ngay, không đóng FreeShow; chưa cài FreeShow thì không coi là bị chặn', async () => {
    const { app, place } = setup()
    writeFileSync(file, JSON.stringify(settings({ a: output(), b: output() })))
    await expect(place.fix()).rejects.toThrow(/kiểu riêng/)
    writeFileSync(file, '{')
    await expect(place.fix()).rejects.toThrow(/Không đọc được/)
    await place.check()
    expect(place.isBlocked()).toBe(false)
    expect(app.close).not.toHaveBeenCalled()
  })
})
