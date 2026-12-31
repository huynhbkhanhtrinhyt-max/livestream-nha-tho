import { describe, expect, it, vi } from 'vitest'
import { createSettingsService, splitStreamUrl, storedSettingsSchema, type StoredSettings } from './settingsService'

// Key giả, có dấu chấm để không trùng mẫu quét bí mật trước khi push.
const FAKE_YT_KEY = 'gia.khoa.yt.1234'

function setup(initial: StoredSettings = { restream: {} }, env: Partial<Record<string, string>> = {}, obsPassword?: string) {
  const save = vi.fn<(s: StoredSettings) => void>()
  let n = 0
  const settings = createSettingsService({
    initial,
    save,
    env: { STANDBY_TEXT: 'Chương trình sắp bắt đầu', ...env },
    readObsPassword: async () => obsPassword,
    newId: () => `id-${++n}`,
  })
  return { settings, save }
}

describe('splitStreamUrl', () => {
  it('tách máy chủ và stream key ở dấu "/" cuối', () => {
    expect(splitStreamUrl(`rtmp://a.rtmp.youtube.com/live2/${FAKE_YT_KEY}`)).toEqual({
      server: 'rtmp://a.rtmp.youtube.com/live2',
      key: FAKE_YT_KEY,
    })
  })
})

describe('settingsService', () => {
  it('chưa nhập gì: máy chủ mặc định, chưa có key, 3 câu có sẵn mặc định', async () => {
    const { settings } = setup()
    const view = await settings.view()
    expect(view.youtube).toEqual({ server: 'rtmp://a.rtmp.youtube.com/live2', keyHint: null, fromEnv: false })
    expect(settings.restreamUrl('youtube')).toBeUndefined()
    expect(settings.tickerPresets()).toHaveLength(3)
    expect(view.obsPassword).toBe('none')
  })

  it('dán key trên web: ffmpeg nhận URL đầy đủ, giao diện chỉ thấy 4 ký tự cuối, lưu vào file', async () => {
    const { settings, save } = setup()
    const view = await settings.update({ youtube: { key: FAKE_YT_KEY } })
    expect(settings.restreamUrl('youtube')).toBe(`rtmp://a.rtmp.youtube.com/live2/${FAKE_YT_KEY}`)
    expect(view.youtube.keyHint).toBe('1234')
    expect(JSON.stringify(view)).not.toContain(FAKE_YT_KEY)
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ restream: { youtube: { server: expect.any(String), key: FAKE_YT_KEY } } }))
  })

  it('công tắc "Tự mở OBS": mặc định bật, tắt thì lưu vào file cho script khởi động đọc', async () => {
    const { settings, save } = setup()
    expect((await settings.view()).autoOpenObs).toBe(true)
    await settings.update({ autoOpenObs: false })
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ autoOpenObs: false }))
    expect(settings.autoOpenObs()).toBe(false)
    expect(settings.lightVideos()).toBe(true)
    await settings.update({ lightVideos: false })
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ lightVideos: false }))
    expect((await settings.view()).lightVideos).toBe(false)
  })

  it('key cũ trong .env vẫn dùng được; xoá trên web thì thôi dùng (không quay lại .env)', async () => {
    const { settings } = setup(undefined, { YT_RTMP_URL: `rtmp://a.rtmp.youtube.com/live2/${FAKE_YT_KEY}` })
    expect((await settings.view()).youtube.fromEnv).toBe(true)
    expect(settings.restreamUrl('youtube')).toContain(FAKE_YT_KEY)
    await settings.update({ youtube: { key: null } })
    expect(settings.restreamUrl('youtube')).toBeUndefined()
  })

  it('mật khẩu OBS: web > .env > tự đọc cấu hình OBS; xoá trên web thì quay về tự đọc', async () => {
    const { settings } = setup(undefined, {}, 'mk-trong-obs')
    expect(await settings.obsPassword()).toBe('mk-trong-obs')
    expect((await settings.view()).obsPassword).toBe('obs')
    await settings.update({ obsPassword: 'mk-tren-web' })
    expect(await settings.obsPassword()).toBe('mk-tren-web')
    await settings.update({ obsPassword: null })
    expect(await settings.obsPassword()).toBe('mk-trong-obs')
  })

  it('chữ màn chờ đổi trên web và báo thay đổi', async () => {
    const { settings } = setup()
    const changes: string[] = []
    settings.onChange((c) => changes.push(c))
    const look = { ...settings.standby(), title: { show: true, text: 'Mừng Chúa Giáng Sinh' }, size: 'large' as const }
    await settings.update({ standby: look })
    expect(settings.standby()).toEqual(look)
    expect(changes).toEqual(['standby'])
  })

  it('màn chờ: dòng phụ nhập bằng bản cũ vẫn dùng; phần màn chờ hỏng thì không mất stream key', () => {
    const { settings } = setup({ restream: {}, standbyText: 'Bắt đầu lúc 19:30' })
    expect(settings.standby()).toMatchObject({ title: { show: true }, text: { show: true, text: 'Bắt đầu lúc 19:30' } })
    const parsed = storedSettingsSchema.parse({ restream: { youtube: { server: 'rtmp://x/live2', key: 'khoa' } }, standby: { size: 'sai' } })
    expect(parsed.standby).toBeUndefined()
    expect(parsed.restream.youtube?.key).toBe('khoa')
  })

  it('chuyển hình: mặc định mờ dần, đổi trên web thì lưu + báo', async () => {
    const { settings, save } = setup()
    const changes: string[] = []
    settings.onChange((c) => changes.push(c))
    expect((await settings.view()).transition).toBe('fade')
    expect((await settings.update({ transition: 'cut' })).transition).toBe('cut')
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ transition: 'cut' }))
    expect(changes).toEqual(['transition'])
  })

  it('câu có sẵn: thêm, chặn trùng, xoá; câu đã bị máy khác xoá thì bỏ qua', () => {
    const { settings } = setup()
    expect(settings.addTickerPreset('Mời các em thiếu nhi về tầng 3')).toHaveLength(4)
    expect(() => settings.addTickerPreset('Mời các em thiếu nhi về tầng 3')).toThrow('đã có sẵn')
    const first = settings.tickerPresets()[0]
    expect(settings.removeTickerPreset(first.id)).toHaveLength(3)
    expect(settings.removeTickerPreset(first.id)).toHaveLength(3)
  })

  it('tối đa 10 câu có sẵn', () => {
    const { settings } = setup()
    for (let i = 0; i < 7; i++) settings.addTickerPreset(`Câu ${i}`)
    expect(() => settings.addTickerPreset('Câu thứ 11')).toThrow('Đã đủ 10')
  })

  it('settings.json cũ còn "recordFolder" (đã bỏ ghi hình 21/12) vẫn đọc được, không mất stream key', () => {
    const youtube = { server: 'rtmp://a.rtmp.youtube.com/live2', key: FAKE_YT_KEY }
    const parsed = storedSettingsSchema.safeParse({ restream: { youtube }, recordFolder: 'D:\\Video' })
    expect(parsed.success).toBe(true)
    expect(parsed.data).toEqual({ restream: { youtube } })
  })
})
