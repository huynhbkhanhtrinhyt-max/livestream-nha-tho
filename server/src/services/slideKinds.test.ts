import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { crc32, deflateRawSync } from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSlideKinds, inspectDeck, looksLikeGame } from './slideKinds'

/** Ghép 1 file zip nhỏ giống .pptx. */
function zip(parts: Record<string, string>): Buffer {
  const files: Buffer[] = []
  const list: Buffer[] = []
  let offset = 0
  for (const [name, text] of Object.entries(parts)) {
    const data = deflateRawSync(Buffer.from(text))
    const head = Buffer.alloc(30)
    head.writeUInt32LE(0x04034b50, 0)
    head.writeUInt16LE(8, 8)
    head.writeUInt16LE(name.length, 26)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(8, 10)
    entry.writeUInt32LE(crc32(text), 16)
    entry.writeUInt32LE(data.length, 20)
    entry.writeUInt16LE(name.length, 28)
    entry.writeUInt32LE(offset, 42)
    files.push(head, Buffer.from(name), data)
    list.push(entry, Buffer.from(name))
    offset += 30 + name.length + data.length
  }
  const table = Buffer.concat(list)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt32LE(table.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...files, table, end])
}

let dir = ''
beforeAll(() => void (dir = mkdtempSync(path.join(os.tmpdir(), 'live-kieu-'))))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
const SLIDE = 'ppt/slides/slide1.xml'
function save(name: string, parts: Record<string, string>): string {
  const file = path.join(dir, name)
  writeFileSync(file, zip(parts))
  return file
}

describe('nhận biết game theo chữ (Daniel chốt 1/1/2027)', () => {
  it.each(['Trò chơi Kinh Thánh', 'tro_choi_giang_sinh', 'GAME thiếu nhi', 'Rung Chuông Vàng 2026', 'Ai là triệu phú', 'Đố vui Kinh Thánh', 'do vui kinh thanh', 'Câu đố Nô-ê', 'Ô chữ', 'Bible Jeopardy', 'Family Feud', 'minigame-tet'])('%s là game', (name) => {
    expect(looksLikeGame(name)).toBe(true)
  })
  it.each(['Thánh Ca 547 Chúc Tôn Chúa', 'BTC Duy Nhất Giêsu', 'Cầu nguyện khai lễ', 'Câu đó Chúa phán cùng tôi', 'Nương náu ở Chúa', 'Đạo vàng son', 'Chiến thắng thử thách', 'Màn hình home', 'Gametes'])('%s là slide thường', (name) => {
    expect(looksLikeGame(name)).toBe(false)
  })
})

describe('nhìn bên trong file PowerPoint', () => {
  it('chữ tự hiện, kiểu chuyển slide: slide thường', async () => {
    expect(await inspectDeck(save('a.pptx', { [SLIDE]: '<p:transition spd="slow"/><p:cTn presetClass="entr" nodeType="afterEffect"/><a:t>Đêm thánh vô cùng</a:t>' }))).toBeNull()
  })
  it.each([
    ['bấm chuột mới hiện', { [SLIDE]: '<p:cTn nodeType="clickEffect"/>' }],
    ['bấm vào hình', { [SLIDE]: '<p:cTn nodeType="interactiveSeq"/>' }],
    ['nút nhảy slide', { [SLIDE]: '<a:hlinkClick r:id="" action="ppaction://hlinkshowjump?jump=nextslide"/>' }],
    ['tự qua slide', { [SLIDE]: '<p:transition advTm="5000"/>' }],
    ['chữ hiện rồi biến mất', { [SLIDE]: '<p:cTn presetClass="exit"/>' }],
    ['có video', { [SLIDE]: '<p:sld/>', 'ppt/media/media1.mp4': 'x' }],
    ['có ảnh động', { [SLIDE]: '<p:sld/>', 'ppt/media/image1.gif': 'x' }],
  ])('%s: cần PowerPoint thật', async (_name, parts) => {
    expect(await inspectDeck(save('b.pptx', parts))).toBe('effects')
  })
  it('link web thường thì không tính; slide đầu ghi "Trò chơi" là game', async () => {
    expect(await inspectDeck(save('c.pptx', { [SLIDE]: '<a:hlinkClick r:id="rId2"/>' }))).toBeNull()
    expect(await inspectDeck(save('d.pptx', { [SLIDE]: '<a:t>TRÒ </a:t><a:t>CHƠI LỚN</a:t>' }))).toBeNull()
    expect(await inspectDeck(save('e.pptx', { [SLIDE]: '<a:t>Trò chơi lớn</a:t>' }))).toBe('game')
  })
  it('file đời cũ hoặc hỏng: nghi ngờ thì dùng PowerPoint thật; mỗi bản chỉ xem 1 lần', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await inspectDeck('C:\\cu.ppt')).toBe('effects')
    const inspect = vi.fn(async () => Promise.reject(new Error('hỏng')))
    const kinds = createSlideKinds(inspect)
    const file = { path: 'a', name: 'a', stamp: '1' }
    expect([await kinds.of(file), await kinds.of(file)]).toEqual(['effects', 'effects'])
    await kinds.of({ ...file, stamp: '2' })
    expect(inspect).toHaveBeenCalledTimes(2)
  })
})
