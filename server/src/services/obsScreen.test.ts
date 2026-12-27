import { describe, expect, it, vi } from 'vitest'
import { createObsScreen, parseScreen, pickScreen, SCREEN_INPUT } from './obsScreen'

describe('obsScreen', () => {
  it('đọc dòng màn hình của OBS, kể cả bản tiếng Việt và màn hình đặt bên trái (toạ độ âm)', () => {
    expect(parseScreen('LG FULL HD: 1920x1080 @ 0,0 (Primary Monitor)', 'a')).toEqual({ id: 'a', name: 'LG FULL HD (1920×1080)', primary: true })
    expect(parseScreen('EPSON PJ: 1280x720 @ -1280,0', 'b')).toEqual({ id: 'b', name: 'EPSON PJ (1280×720)', primary: false })
    expect(parseScreen('Dell: 1920x1080 @ 0,1080', 'c')?.primary).toBe(false)
    expect(parseScreen('[Select a display to capture]', 'DUMMY')).toBeNull()
  })

  it('chọn màn hình', () => {
    const screens = [
      { id: 'a', name: 'a', primary: true },
      { id: 'b', name: 'b', primary: false },
    ]
    expect(pickScreen(screens, null)).toBe('b')
    expect(pickScreen(screens, 'a')).toBe('a')
    expect(pickScreen(screens, 'da-rut')).toBe('b')
    expect(pickScreen(screens.slice(0, 1), null)).toBeNull()
  })

  it('cách xếp màn hình: hỏi câu không đụng tới nguồn; nguồn bị xoá thì báo lỗi', async () => {
    const monitors = [{ monitorName: 'EPSON PJ(1)', monitorPositionX: 1920 }]
    const request = vi.fn(async (type: string): Promise<unknown> => (type === 'GetMonitorList' ? { monitors } : { inputSettings: {} }))
    const screen = createObsScreen(request)
    const before = await screen.layout()
    expect(await screen.layout()).toBe(before)
    monitors.pop()
    expect(await screen.layout()).not.toBe(before)
    expect(request).not.toHaveBeenCalledWith('GetInputPropertiesListPropertyItems', expect.anything())
    request.mockRejectedValueOnce(new Error('không có nguồn'))
    await expect(screen.layout()).rejects.toThrow()
  })

  it('tạo nguồn đang ẩn, không quay con trỏ chuột; đúng màn hình rồi thì không đặt lại', async () => {
    let current = 'DUMMY'
    const request = vi.fn(async (type: string, data?: Record<string, unknown>): Promise<unknown> => {
      if (type === 'GetInputList') return { inputs: [] }
      if (type === 'GetInputSettings') return { inputSettings: { monitor_id: current } }
      if (type === 'SetInputSettings') current = (data?.inputSettings as { monitor_id: string }).monitor_id
      return {}
    })
    const screen = createObsScreen(request)
    await screen.ensure('_HDMI hình')
    expect(request).toHaveBeenLastCalledWith('CreateInput', expect.objectContaining({ inputName: SCREEN_INPUT, sceneItemEnabled: false, inputSettings: { capture_cursor: false } }))
    await screen.use('b')
    await screen.use('b')
    expect(request.mock.calls.filter(([type]) => type === 'SetInputSettings')).toHaveLength(1)
  })
})
