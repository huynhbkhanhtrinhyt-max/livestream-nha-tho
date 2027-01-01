import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createOwnShow } from './freeshow/ownShow'
import type { ShowFiles } from './freeshow/showFiles'
import { createLightDeck } from './lightDeck'
import { createLyricsService } from './lyricsService'
import { createSlideCache } from './slideCache'
import { createSlideStyle } from './slideStyle'

let dir = ''
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'live-nhe-'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const file = { path: 'C:\\Le\\Bai.pptx', name: 'Bai', stamp: '1' }
function setup() {
  const ask = vi.fn(async ({ index }: { index: number }): Promise<unknown> => ({ picture: 'QUJD', text: `Lời ${index}`, main: null, graphic: false, hidden: index === 2 }))
  const cache = createSlideCache(dir)
  return { ask, cache, deck: createLightDeck({ ask, cache, total: async () => 3 }) }
}

describe('chiếu PowerPoint bằng ảnh (Daniel chốt 1/1/2027)', () => {
  it('chụp 1 lần rồi dùng mãi: lần sau không hỏi PowerPoint; ảnh hiện đủ cả slide', async () => {
    const { ask, deck } = setup()
    expect(await deck.prepare(file, () => false)).toBe(true)
    const show = await deck.open(file)
    expect(ask).toHaveBeenCalledTimes(3)
    expect(show).toMatchObject({ id: file.path, app: 'powerpoint', slides: [{ info: { text: 'Lời 1', index: 1, total: 3 }, background: { kind: 'image', fit: 'contain' } }, { hidden: true }, {}] })
    expect(await setup().deck.open(file)).toEqual(show)
  })

  it('đang bận thì dừng giữa chừng, lần sau chụp tiếp', async () => {
    const { ask, deck } = setup()
    expect(await deck.prepare(file, () => ask.mock.calls.length === 1)).toBe(false)
    expect(await deck.prepare(file, () => false)).toBe(true)
    expect(ask).toHaveBeenCalledTimes(3)
  })

  it('chiếu: máy hiện là PowerPoint, qua slide thì bỏ slide đang ẩn, hết bài thì đứng yên', async () => {
    const show = await setup().deck.open(file)
    const lyrics = createLyricsService({ getRoute: () => ({ source: 'local', hdmiMode: 'full' }) })
    const own = createOwnShow({ shows: { all: async () => [] } as unknown as ShowFiles, onSlide: lyrics.pushOwnShow })
    own.play(show, 0)
    expect(own.file()).toBe(file.path)
    expect(lyrics.localDevice()).toMatchObject({ app: 'powerpoint', online: true, slide: { text: 'Lời 1', index: 1, total: 3 } })
    lyrics.sweep()
    expect(lyrics.localDevice()?.online).toBe(true)
    own.step('next')
    expect(lyrics.localDevice()?.slide?.index).toBe(3)
    own.step('next')
    expect(own.current()?.info.index).toBe(3)
    own.step('previous')
    expect(own.current()?.info.index).toBe(1)
    own.stop()
    expect(lyrics.localDevice()).toBeNull()
  })
})

describe('chiếu kiểu nào', () => {
  it('Tự động theo sức máy; chọn hẳn 1 kiểu thì theo kiểu đó; [Chiếu nhẹ cho buổi này] chỉ trong buổi', () => {
    const style = (choice: 'auto' | 'full' | 'light', strong: boolean) => createSlideStyle({ choice: () => choice, strong, onChange: () => {} })
    expect([style('auto', true).light(), style('auto', false).light(), style('full', false).light(), style('light', true).light()]).toEqual([false, true, false, true])
    const strong = style('auto', true)
    strong.setToday(true)
    expect(strong.getState()).toEqual({ choice: 'auto', now: 'light', today: true })
    strong.setToday(false)
    expect(strong.light()).toBe(false)
  })
})
