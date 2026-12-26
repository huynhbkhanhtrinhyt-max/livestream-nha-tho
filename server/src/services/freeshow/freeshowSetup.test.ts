import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { improve, isApiOn, isOnMainScreen, OFF_SCREEN_X } from './freeshowSettings'
import { createFreeshowSetup, START_MS } from './freeshowSetup'

const FULL = { x: 0, y: 0, width: 1920, height: 1080 }
const output = (more: Record<string, unknown> = {}) => ({ enabled: true, name: 'Output 1', color: '#F0008C', bounds: FULL, screen: '123', ...more })
const settings = (outputs: Record<string, unknown>) => ({ language: 'en', ports: { stage: 5511 }, serverData: { remote: { password: 'x' }, companion: { enabled: false } }, outputs }) as unknown as Parameters<typeof improve>[0]

const ON = { remote: { password: 'x' }, companion: { enabled: true } }

describe('cài đặt FreeShow mà nút [Chỉnh giúp FreeShow] sửa (26/12)', () => {
  it('đặt ở màn hình chính thì bị chặn; ở chỗ máy chiếu, ngoài màn hình, đã khoá hoặc chỉ gửi qua mạng thì không', () => {
    expect(isOnMainScreen(settings({ a: output() }))).toBe(true)
    expect(isOnMainScreen(settings({ a: output({ bounds: { ...FULL, x: 1920 } }) }))).toBe(false)
    expect(isOnMainScreen(settings({ a: output({ bounds: { ...FULL, x: -1920 } }) }))).toBe(false)
    expect(isOnMainScreen(settings({ a: output({ bounds: { ...FULL, y: 1080 } }) }))).toBe(false)
    expect(isOnMainScreen(settings({ a: output({ boundsLocked: true }) }))).toBe(false)
    expect(isOnMainScreen(settings({ a: output({ invisible: true }), b: output({ enabled: false }) }))).toBe(false)
  })

  it('chỉ đổi chỗ đặt + bật API, giữ nguyên mọi cài đặt khác', () => {
    const before = settings({ a: output({ style: 'x' }), ndi: output({ invisible: true }) })
    const after = improve(before, true)
    expect(after).toEqual({ ...before, serverData: ON, outputs: { ...before.outputs, a: { ...before.outputs.a, bounds: { ...FULL, x: OFF_SCREEN_X }, screen: null, boundsLocked: false } } })
    expect(isOnMainScreen(after)).toBe(false)
  })

  it('có máy chiếu: chỉ bật API; mật khẩu API đã đặt thì giữ; FreeShow chưa từng ghi mục này cũng bật được', () => {
    const before = settings({ a: output() })
    expect(improve(before, false)).toEqual({ ...before, serverData: ON })
    const locked = { ...before, serverData: { companion: { enabled: false, password: '1' } } }
    expect(improve(locked, false).serverData).toEqual({ companion: { enabled: true, password: '1' } })
    expect(isApiOn(improve({ outputs: before.outputs }, false))).toBe(true)
  })

  it('2 cửa sổ chiếu, hoặc ép cỡ hình riêng: không tự dời (cắm máy chiếu vào FreeShow sẽ không tự đưa sang), vẫn bật API; API bật rồi thì báo', () => {
    for (const outputs of [{ a: output(), b: output() }, { a: output({ forcedResolution: { width: 1280, height: 720 } }) }]) {
      const before = settings(outputs)
      expect(improve(before, true)).toEqual({ ...before, serverData: ON })
      expect(() => improve({ ...before, serverData: ON }, true)).toThrow(/Ctrl \+ O/)
    }
  })
})

describe('nút [Chỉnh giúp FreeShow]', () => {
  let dir: string
  let file: string
  const running = { pid: 77, exe: 'C:\\FreeShow.exe' }
  const setup = (closes = true) => {
    let alive = true
    let now = Date.parse('2026-12-26T08:00:00Z')
    const apiOpen = vi.fn(async () => false)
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
    const place = createFreeshowSetup({ file, backupDir: path.join(dir, 'cu'), app, apiOpen, now: () => now, closeWaitMs: 0 })
    return { app, place, apiOpen, wait: (ms: number) => void (now += ms) }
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
    await place.check(true)
    expect(place.isBlocked()).toBe(true)
    expect(place.api()).toBe('off')
    await place.fix(true)
    expect(app.close).toHaveBeenCalledWith(77)
    expect(isApiOn(saved())).toBe(true)
    expect(saved().outputs.a).toMatchObject({ name: 'Vừa lưu', bounds: { x: OFF_SCREEN_X, y: 0, width: 1920, height: 1080 } })
    expect(readdirSync(path.join(dir, 'cu'))).toHaveLength(1)
    expect(app.open).toHaveBeenCalledWith(running.exe)
    expect(place.isBlocked()).toBe(false)
    expect(place.api()).toBe('starting')
  })

  it('cửa sổ chiếu đã ở ngoài màn hình rồi thì chỉ bật API; bảo chiếu mà không mở thì dời lại', async () => {
    const elsewhere = settings({ a: output({ bounds: { ...FULL, x: 1920 }, screen: 'may-chieu' }) })
    const { app, place } = setup()
    app.close.mockImplementation(async () => void app.isRunning.mockReturnValue(false))
    writeFileSync(file, JSON.stringify(elsewhere))
    await place.fix(true)
    expect(saved()).toEqual({ ...elsewhere, serverData: ON })
    place.setRefused(true)
    await place.fix(true)
    expect(saved().outputs.a.bounds.x).toBe(OFF_SCREEN_X)
    expect(place.isRefused()).toBe(false)
  })

  it('API: tin cổng đang mở hơn file; đã bật mà cổng chưa mở là đang khởi động, chờ lâu quá mới coi là chưa bật', async () => {
    const { place, apiOpen, wait } = setup()
    apiOpen.mockResolvedValue(true) // vừa bật trong FreeShow, file vẫn ghi là tắt
    await place.check(true)
    expect(place.api()).toBe('on')
    apiOpen.mockResolvedValue(false)
    await place.check(true)
    expect(place.api()).toBe('off')
    writeFileSync(file, JSON.stringify({ ...settings({ a: output() }), serverData: ON }))
    await place.check(true)
    expect(place.api()).toBe('starting')
    wait(START_MS + 1)
    await place.check(true)
    expect(place.api()).toBe('off')
    await place.check(false) // đóng FreeShow rồi mở lại: tính giờ lại từ đầu
    expect(place.api()).toBe('on')
    await place.check(true)
    expect(place.api()).toBe('starting')
  })

  it('FreeShow không chịu đóng (đang hỏi lưu bài): báo, không đụng vào file, không mở thêm', async () => {
    const { app, place } = setup(false)
    await expect(place.fix(true)).rejects.toThrow(/lưu bài/)
    expect(saved().outputs.a.bounds.x).toBe(0)
    expect(app.open).not.toHaveBeenCalled()
  })

  it('cài đặt kiểu riêng hoặc không đọc được: báo ngay, không đóng FreeShow; chưa cài FreeShow thì không coi là bị chặn', async () => {
    const { app, place } = setup()
    writeFileSync(file, JSON.stringify({ ...settings({ a: output(), b: output() }), serverData: ON }))
    await expect(place.fix(true)).rejects.toThrow(/kiểu riêng/)
    writeFileSync(file, '{')
    await expect(place.fix(true)).rejects.toThrow(/Không đọc được/)
    await place.check(true)
    expect(place.isBlocked()).toBe(false)
    expect(app.close).not.toHaveBeenCalled()
  })
})
