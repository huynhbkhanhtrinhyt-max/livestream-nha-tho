import { describe, expect, it, vi } from 'vitest'
import { createObsWindow, WINDOW_INPUT } from './obsWindow'

describe('obsWindow', () => {
  it('tạo nguồn đang ẩn, quay kiểu WGC, phải đúng tiêu đề; đã có thì thôi', async () => {
    let inputs: Array<{ inputName: string }> = []
    const request = vi.fn(async (type: string, data?: Record<string, unknown>): Promise<unknown> => {
      if (type === 'GetInputList') return { inputs }
      if (type === 'CreateInput') inputs = [{ inputName: String(data?.inputName) }]
      return {}
    })
    const window = createObsWindow(request)
    await window.ensure('_HDMI hình')
    await window.ensure('_HDMI hình')
    const created = request.mock.calls.filter(([type]) => type === 'CreateInput')
    expect(created).toHaveLength(1)
    expect(created[0][1]).toMatchObject({ inputName: WINDOW_INPUT, sceneItemEnabled: false, inputSettings: { method: 2, priority: 1, cursor: false } })
  })

  it('chiếu lại cùng tiêu đề vẫn đặt lại để OBS tìm ngay', async () => {
    const request = vi.fn(async () => ({}))
    const window = createObsWindow(request)
    await window.use('Bài hát:screenClass:POWERPNT.EXE')
    await window.use('Bài hát:screenClass:POWERPNT.EXE')
    expect(request).toHaveBeenCalledTimes(2)
  })
})
