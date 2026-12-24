import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRemoteViewService } from './remoteViewService'

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

function setup() {
  const close = vi.fn()
  let finish: (() => void) | null = null
  let fail: ((error: Error) => void) | null = null
  let dropped = () => {}
  const service = createRemoteViewService({
    onChange: () => {},
    open: (onNote, onClosed) => {
      onNote('Đang tải…')
      dropped = onClosed
      return new Promise((resolve, reject) => {
        finish = () => resolve({ address: 'https://vi-du.trycloudflare.com', close })
        fail = reject
      })
    },
  })
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  return { service, close, settle, finish: () => finish?.(), fail: (error: Error) => fail?.(error), drop: () => dropped() }
}

describe('remoteViewService', () => {
  it('bật: báo tiến độ, xong thì có link kèm mã', async () => {
    const t = setup()
    t.service.start()
    expect(t.service.getState()).toMatchObject({ state: 'preparing', note: 'Đang tải…', link: null })
    t.finish()
    await t.settle()
    const { state, link } = t.service.getState()
    expect(state).toBe('on')
    expect(link).toMatch(/^https:\/\/vi-du\.trycloudflare\.com\/xem\/[a-z2-9]{6}$/)
    expect(t.service.isCode(link!.split('/').pop()!)).toBe(true)
    t.service.stop()
    expect(t.close).toHaveBeenCalledOnce()
    expect(t.service.isCode(link!.split('/').pop()!)).toBe(false)
  })

  it('bấm Tắt lúc đang mở dở: đường hầm mở xong cũng bị đóng', async () => {
    const t = setup()
    t.service.start()
    t.service.stop()
    t.finish()
    await t.settle()
    expect(t.close).toHaveBeenCalledOnce()
    expect(t.service.getState().state).toBe('off')
  })

  it('mở không được hoặc bị ngắt giữa chừng thì báo việc cần làm, mọi người ra hết', async () => {
    const failed = setup()
    failed.service.start()
    failed.fail(new Error('mất mạng'))
    await failed.settle()
    expect(failed.service.getState()).toMatchObject({ state: 'error', note: expect.stringContaining('Kiểm tra internet') })
    const t = setup()
    t.service.start()
    t.finish()
    await t.settle()
    t.service.viewers.join({ name: 'Nam', device: 'iPhone', withPassword: true })
    t.drop()
    expect(t.service.getState()).toMatchObject({ state: 'error', link: null, viewers: [] })
  })

  it('mặc định 1080p + có link là vào ngay; bật duyệt thì người mới phải chờ, tắt lại thì được vào luôn', async () => {
    const t = setup()
    t.service.start()
    t.finish()
    await t.settle()
    const enter = (name: string) => t.service.viewers.join({ name, device: 'iPhone', withPassword: false })?.seat
    expect(t.service.getState()).toMatchObject({ resolution: '1080', approval: false })
    expect(enter('Nam')).toBe('watching')
    t.service.setApproval(true)
    expect(enter('Hoa')).toBe('waiting')
    expect(t.service.getState()).toMatchObject({ approval: true, viewers: [{ name: 'Nam' }], waiting: [{ name: 'Hoa' }] })
    t.service.setApproval(false)
    expect(t.service.getState().viewers.map((v) => v.name)).toEqual(['Nam', 'Hoa'])
    t.service.stop()
  })

  it('đổi link: mã cũ hết dùng, người đang xem ra hết', async () => {
    const t = setup()
    t.service.start()
    t.finish()
    await t.settle()
    const old = t.service.getState().link!
    t.service.viewers.join({ name: 'Nam', device: 'iPhone', withPassword: true })
    t.service.newLink()
    expect(t.service.getState().link).not.toBe(old)
    expect(t.service.isCode(old.split('/').pop()!)).toBe(false)
    expect(t.service.getState().viewers).toEqual([])
    t.service.stop()
  })
})
