import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLightVideos } from './lightVideos'

let dir = ''
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'live-nhe-'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const settle = () => new Promise((resolve) => setTimeout(resolve, 40))

function setup(codec = 'av1', height: 720 | 1080 = 1080) {
  const source = path.join(dir, 'Giáng sinh.mp4')
  writeFileSync(source, 'goc')
  const out = path.join(dir, 'nhe')
  let streaming = false
  let on = true
  let finish: (ok: boolean) => void = () => {}
  let say: (percent: number) => void = () => {}
  const stop = vi.fn(() => finish(false))
  const convert = vi.fn((_input: string, output: string, _seconds: number, onPercent: (percent: number) => void) => {
    say = onPercent
    return { stop, done: new Promise<boolean>((resolve) => (finish = (ok) => (ok && writeFileSync(output, 'nhe'), resolve(ok)))) }
  })
  const onReady = vi.fn()
  const deps = { dir: out, isStreaming: () => streaming, isOn: () => on, getHeight: () => height, probe: async () => ({ hasPicture: true, seconds: 30, rotation: 0, codec, width: 3840, height: codec === 'av1' ? 2160 : 100, hdr: false }), onChange: vi.fn(), onReady, convert }
  return { light: createLightVideos(deps), again: () => createLightVideos(deps), source, out, convert, onReady, stop, say: (p: number) => say(p), finish: (ok: boolean) => finish(ok), stream: (value: boolean) => void (streaming = value), turn: (value: boolean) => void (on = value) }
}

describe('bản nhẹ của video nặng (Daniel chốt 29/12)', () => {
  it('video nặng: vẫn đưa file gốc tới khi bản nhẹ xong; lần bật sau dùng lại, không làm lại', async () => {
    const s = setup()
    s.light.want(s.source)
    s.light.want(s.source)
    await settle()
    s.say(45)
    expect(s.light.percent(s.source)).toBe(45)
    expect(s.light.fileOf(s.source)).toBe(s.source)
    s.finish(true)
    await settle()
    expect(s.onReady).toHaveBeenCalledWith(s.source)
    expect(s.light.fileOf(s.source)).toContain('nhe')
    expect(s.light.percent(s.source)).toBeNull()
    const next = s.again()
    next.want(s.source)
    await settle()
    expect(next.isLight(s.source)).toBe(true)
    expect(s.convert).toHaveBeenCalledOnce()
  })

  it('video thường: không đụng tới', async () => {
    const s = setup('h264')
    s.light.want(s.source)
    await settle()
    expect(s.convert).not.toHaveBeenCalled()
    expect(s.light.fileOf(s.source)).toBe(s.source)
  })

  it('đang làm mà bấm phát sóng: dừng ngay, không để lại file dở, hết phát thì làm lại', async () => {
    const s = setup()
    s.light.want(s.source)
    await settle()
    s.stream(true)
    s.say(50)
    await settle()
    expect(s.stop).toHaveBeenCalledOnce()
    expect(readdirSync(s.out)).toEqual([])
    s.stream(false)
    s.light.want(s.source) // đang xếp hàng sẵn, không xếp thêm
    s.light.start()
    s.light.stop()
    expect(s.light.isLight(s.source)).toBe(false)
  })

  it('đang phát mà thêm lại video đã có bản nhẹ: dùng bản nhẹ ngay lập tức, không chờ hết phát (31/12)', async () => {
    const s = setup()
    s.light.want(s.source)
    await settle()
    s.finish(true)
    await settle()
    s.stream(true)
    const next = s.again()
    next.want(s.source)
    expect(next.fileOf(s.source)).toContain('nhe')
    expect(s.convert).toHaveBeenCalledOnce()
  })

  it('tắt trong Cài đặt: chiếu file gốc, thôi làm dở; bật lại thì làm tiếp (31/12)', async () => {
    const s = setup()
    s.light.want(s.source)
    await settle()
    s.turn(false)
    s.light.halt()
    await settle()
    expect(s.stop).toHaveBeenCalledOnce()
    s.light.want(s.source)
    await settle()
    expect(s.convert).toHaveBeenCalledOnce()
    s.turn(true)
    s.light.want(s.source)
    await settle()
    s.finish(true)
    await settle()
    expect(s.light.isLight(s.source)).toBe(true)
    s.turn(false)
    expect(s.light.fileOf(s.source)).toBe(s.source)
  })

  it('máy yếu: làm bản 720p, để riêng với bản Full HD', async () => {
    const s = setup('av1', 720)
    s.light.want(s.source)
    await settle()
    s.finish(true)
    await settle()
    expect(s.convert.mock.calls[0]).toHaveLength(5)
    expect(s.light.fileOf(s.source)).toMatch(/-720\.mp4$/)
  })

  it('không làm được thì chiếu file gốc, không thử lại hoài; xoá video thì xoá luôn bản nhẹ', async () => {
    const s = setup()
    s.light.want(s.source)
    await settle()
    s.finish(false)
    await settle()
    s.light.want(s.source)
    await settle()
    expect(s.convert).toHaveBeenCalledOnce()
    const good = setup()
    good.light.want(good.source)
    await settle()
    good.finish(true)
    await settle()
    expect(readdirSync(good.out)).toHaveLength(1)
    good.light.forget(good.source)
    expect(readdirSync(good.out)).toHaveLength(0)
  })
})
