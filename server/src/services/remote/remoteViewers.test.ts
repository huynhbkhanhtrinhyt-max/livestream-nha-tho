import { describe, expect, it, vi } from 'vitest'
import { MAX_REMOTE_VIEWERS } from '../../../../shared/protocol'
import { createRemoteViewers, MAX_WAITING, REMOTE_AWAY_MS } from './remoteViewers'

function setup() {
  let time = 0
  const onChange = vi.fn()
  const rule = { approval: true }
  const room = createRemoteViewers({ onChange, needsApproval: () => rule.approval, now: () => time })
  const enter = (name: string, withPassword = false) => room.join({ name, device: 'iPhone', withPassword })
  return { room, rule, enter, onChange, wait: (ms: number) => void (time += ms) }
}

describe('remoteViewers', () => {
  it('có mật khẩu thì vào thẳng, không có thì chờ duyệt rồi mới xem được', () => {
    const { room, enter } = setup()
    expect(enter('Anh A', true)?.seat).toBe('watching')
    const waiting = enter('Cô B')!
    expect(waiting.seat).toBe('waiting')
    expect(room.canWatch(waiting.token)).toBe(false)
    room.admit(room.waiting()[0].id)
    expect(room.beat(waiting.token, 'weak')).toBe('watching')
    expect(room.canWatch(waiting.token)).toBe(true)
    expect(room.viewers().map((v) => [v.name, v.withPassword, v.quality])).toEqual([['Anh A', true, null], ['Cô B', false, 'weak']])
  })

  it('tắt duyệt: vào thẳng tới khi đủ chỗ; người chờ từ trước được cho vào hết, hết chỗ thì vào khi có người ra', () => {
    const { room, rule, enter } = setup()
    enter('Chờ 1')
    const last = enter('Chờ 2')!
    for (let i = 0; i < MAX_REMOTE_VIEWERS - 1; i++) enter(`Người ${i}`, true)
    rule.approval = false
    room.admitAll()
    expect(room.viewers()).toHaveLength(MAX_REMOTE_VIEWERS)
    expect(room.waiting().map((w) => w.name)).toEqual(['Chờ 2'])
    expect(enter('Thêm')).toBeNull()
    expect(room.beat(last.token, null)).toBe('waiting')
    room.remove(room.viewers()[0].id)
    expect(room.beat(last.token, null)).toBe('watching')
  })

  it('đủ người: mật khẩu cũng không vào thêm được, duyệt thêm thì báo lỗi', () => {
    const { room, enter } = setup()
    for (let i = 0; i < MAX_REMOTE_VIEWERS; i++) enter(`Người ${i}`, true)
    expect(enter('Người nữa', true)).toBeNull()
    enter('Người chờ')
    expect(() => room.admit(room.waiting()[0].id)).toThrow(`Đã đủ ${MAX_REMOTE_VIEWERS} người xem`)
    room.remove(room.viewers()[0].id)
    room.admit(room.waiting()[0].id)
    expect(room.viewers()).toHaveLength(MAX_REMOTE_VIEWERS)
  })

  it('cho thoát: ngừng xem ngay, xin vào lại được', () => {
    const { room, enter } = setup()
    const person = enter('Nam', true)!
    room.remove(room.viewers()[0].id)
    expect(room.canWatch(person.token)).toBe(false)
    expect(room.beat(person.token, null)).toBe('removed')
    expect(enter('Nam')?.seat).toBe('waiting')
  })

  it('khoá màn hình điện thoại thì nhường chỗ, quay lại khỏi duyệt lại; hết chỗ thì báo đủ người', () => {
    const { room, enter, wait } = setup()
    const person = enter('Nam', true)!
    wait(REMOTE_AWAY_MS + 1)
    room.sweep()
    expect(room.viewers()).toEqual([])
    expect(room.beat(person.token, null)).toBe('watching')
    wait(REMOTE_AWAY_MS + 1)
    room.sweep()
    for (let i = 0; i < MAX_REMOTE_VIEWERS; i++) enter(`Người ${i}`, true)
    expect(room.beat(person.token, null)).toBe('full')
  })

  it('danh sách chờ có giới hạn, người bỏ đi thì tự mất', () => {
    const { room, enter, wait } = setup()
    for (let i = 0; i < MAX_WAITING; i++) enter(`Lạ ${i}`)
    expect(enter('Lạ nữa')).toBeNull()
    wait(REMOTE_AWAY_MS + 1)
    room.sweep()
    expect(room.waiting()).toEqual([])
  })
})
