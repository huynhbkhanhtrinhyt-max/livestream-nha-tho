import { describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import { PREVIEW_REFUSED } from '../../../shared/previewFrame'
import { createPreviewClients, REPEAT_MS } from './previewClients'

function socket() {
  return { readyState: WebSocket.OPEN as WebSocket['readyState'], bufferedAmount: 0, send: vi.fn(), close: vi.fn() }
}
const jpeg = Buffer.from('ảnh')

describe('previewClients', () => {
  it('máy chính nhận mọi hình, máy khác nhận nửa số hình', () => {
    const clients = createPreviewClients()
    const main = socket()
    const phone = socket()
    clients.add(main, 't1', true)
    clients.add(phone, 't2', false)
    for (let i = 0; i < 30; i++) clients.push(jpeg, true)
    expect(main.send).toHaveBeenCalledTimes(30)
    expect(phone.send).toHaveBeenCalledTimes(15)
  })

  it('cảnh đứng yên: gửi 1 lần rồi mỗi giây 1 lần; trang mở sau vẫn có hình ngay', () => {
    let clock = 10_000
    const clients = createPreviewClients(() => clock)
    const first = socket()
    clients.add(first, 't1', true)
    clients.push(jpeg, true)
    clients.push(jpeg, false)
    const late = socket()
    clients.add(late, 't1', true)
    clients.push(jpeg, false)
    expect(first.send).toHaveBeenCalledTimes(1)
    expect(late.send).toHaveBeenCalledTimes(1)
    clock += REPEAT_MS
    clients.push(jpeg, false)
    expect(first.send).toHaveBeenCalledTimes(2)
  })

  it('mạng chậm (ảnh trước chưa gửi xong) thì bỏ hình, hết nghẽn thì gửi hình mới nhất dù cảnh đứng yên', () => {
    const clients = createPreviewClients()
    const slow = socket()
    clients.add(slow, 't1', true)
    slow.bufferedAmount = 50_000
    clients.push(jpeg, true)
    expect(slow.send).not.toHaveBeenCalled()
    slow.bufferedAmount = 0
    clients.push(jpeg, false)
    expect(slow.send).toHaveBeenCalledTimes(1)
  })

  it('OBS hụt hình lúc đang phát: ngắt hết với mã riêng để trang chuyển cách xem', () => {
    const clients = createPreviewClients()
    const main = socket()
    clients.add(main, 't1', true)
    clients.refuse()
    expect(main.close).toHaveBeenCalledWith(PREVIEW_REFUSED, 'obs-busy')
  })

  it('phiên bị thoát thì ngắt đúng trang của phiên đó', () => {
    const clients = createPreviewClients()
    const kicked = socket()
    const other = socket()
    clients.add(kicked, 't1', false)
    clients.add(other, 't2', false)
    clients.revoke('t1', 4001, 'kicked')
    expect(kicked.close).toHaveBeenCalledWith(4001, 'kicked')
    expect(other.close).not.toHaveBeenCalled()
  })
})
