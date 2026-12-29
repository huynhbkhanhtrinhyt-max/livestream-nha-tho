import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFreeshowFolders } from './freeshow/freeshowFolders'
import { createSlideFolders, type StoredFolders } from './slideFolders'

let root = ''
const at = (...parts: string[]) => path.join(root, ...parts)
const put = (file: string, text = 'x') => {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, text)
}
beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), 'live-thu-muc-'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

function setup(initial: StoredFolders = { powerpoint: null, backgrounds: null, audio: null }) {
  put(at('app', 'config.json'), JSON.stringify({ dataPath: at('Documents', 'FreeShow'), khac: 1 }))
  put(at('app', 'settings.json'), JSON.stringify({ mediaFolders: { pictures: { path: at('Pictures'), default: true }, a1: { path: at('Documents', 'FreeShow', 'Background') } }, audioFolders: {} }))
  const whileClosed = vi.fn(async (task: () => Promise<void>) => task())
  const pick = vi.fn(async (): Promise<string | null> => null)
  const [save, open, onChange] = [vi.fn(), vi.fn(), vi.fn()]
  const folders = createSlideFolders({ initial, save, documentsDir: async () => at('Documents'), freeshow: createFreeshowFolders({ appDir: at('app'), whileClosed }), pick, open, onChange })
  return { folders, pick, save, open, onChange, whileClosed }
}

describe('thư mục của kiểu Máy này (Daniel chốt 29/12)', () => {
  it('PowerPoint: tự tạo Documents\\Powerpoint; file xếp như Windows, bỏ file tạm và file khác loại', async () => {
    const { folders } = setup()
    expect((await folders.all())[0]).toEqual({ kind: 'powerpoint', labels: ['Documents\\Powerpoint'], count: 0, chosen: false, missing: false })
    expect(existsSync(at('Documents', 'Powerpoint'))).toBe(true)
    for (const name of ['10. Kết.pptx', '2. Thánh ca.PPT', '~$2. Thánh ca.pptx', 'ghi chú.txt', '1. Mở đầu.ppsx']) put(at('Documents', 'Powerpoint', name))
    expect((await folders.files('powerpoint')).files.map((file) => file.name)).toEqual(['1. Mở đầu', '2. Thánh ca', '10. Kết'])
  })

  it('đổi thư mục thì nhớ; bấm Huỷ hoặc chọn lại chỗ cũ thì không đổi; thư mục mất thì báo', async () => {
    const { folders, pick, save, onChange, open } = setup()
    expect((await folders.change('powerpoint')).changed).toBe(false)
    pick.mockResolvedValueOnce(at('Documents', 'Powerpoint'))
    expect((await folders.change('powerpoint')).changed).toBe(false)
    pick.mockResolvedValueOnce(at('Lễ 03-01'))
    const { changed, folders: now } = await folders.change('powerpoint')
    expect(changed).toBe(true)
    expect(save).toHaveBeenCalledWith({ powerpoint: at('Lễ 03-01'), backgrounds: null, audio: null })
    expect(onChange).toHaveBeenCalledOnce()
    expect(now[0]).toMatchObject({ labels: [at('Lễ 03-01')], chosen: true, missing: true })
    await expect(folders.show('powerpoint')).rejects.toThrow(/Bấm Đổi/)
    expect(open).not.toHaveBeenCalled()
  })

  it('FreeShow: thư mục của nó + thư mục tự thêm, không lấy Pictures của Windows', async () => {
    const { folders } = setup()
    put(at('Documents', 'FreeShow', 'Background', 'nen.mp4'))
    put(at('Pictures', 'rieng.jpg'))
    put(at('Documents', 'FreeShow', 'Shows', 'Thi ca.show'))
    const [, shows, backgrounds] = await folders.all()
    expect(shows).toMatchObject({ labels: ['Documents\\FreeShow\\Shows'], count: 1 })
    expect(backgrounds).toMatchObject({ labels: ['Documents\\FreeShow\\Media', 'Documents\\FreeShow\\Background'], count: 1, missing: false })
  })

  it('đổi chỗ bài hát: đóng FreeShow, chép dữ liệu sang mà không ghi đè, gom file .show vào Shows, bản cũ giữ nguyên', async () => {
    const { folders, pick, whileClosed } = setup()
    put(at('Documents', 'FreeShow', 'Shows', 'Thi ca.show'), 'cu')
    put(at('Documents', 'FreeShow', 'Shows', 'Chúa đến.show'), 'cu')
    put(at('Documents', 'FreeShow', 'Config', 'templates.json'), '{}')
    put(at('USB', 'Thi ca.show'), 'moi')
    put(at('USB', 'Shows', 'Chúa đến.show'), 'da-co')
    pick.mockResolvedValueOnce(at('USB'))
    expect((await folders.change('shows')).changed).toBe(true)
    expect(whileClosed).toHaveBeenCalledOnce()
    expect(JSON.parse(readFileSync(at('app', 'config.json'), 'utf8'))).toEqual({ dataPath: at('USB'), khac: 1 })
    expect(readFileSync(at('USB', 'Shows', 'Chúa đến.show'), 'utf8')).toBe('da-co')
    expect(existsSync(at('USB', 'Config', 'templates.json'))).toBe(true)
    expect(existsSync(at('USB', 'Shows', 'Thi ca.show'))).toBe(true)
    expect(readFileSync(at('Documents', 'FreeShow', 'Shows', 'Thi ca.show'), 'utf8')).toBe('cu')
  })
})
