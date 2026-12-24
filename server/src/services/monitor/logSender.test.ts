import { generateKeyPairSync, randomBytes } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { openText } from '../../lib/logBox'
import { createLogSender, FLUSH_MS, KEEP_FOR_URGENT, MAX_PER_DAY, RETRY_MS, URGENT_GAP_MS } from './logSender'

const keys = generateKeyPairSync('x25519')
const publicKey = keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
const privateKey = keys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()

function setup() {
  let time = 1_000_000_000
  let ok = true
  const boxes: string[] = []
  const fetchFn = vi.fn(async (_url: unknown, init?: RequestInit) => {
    if (!ok) throw new Error('mất mạng')
    boxes.push(String(init?.body))
    return new Response('{}')
  })
  const sender = createLogSender({ url: 'https://vi-du.test/kenh', publicKey, machine: 'MAY', fetchFn: fetchFn as typeof fetch, now: () => time })
  return {
    sender,
    boxes,
    wait: (ms: number) => void (time += ms),
    setOnline: (value: boolean) => void (ok = value),
    received: () => boxes.flatMap((box) => (JSON.parse(openText(privateKey, box)) as { lines: string[] }).lines),
  }
}

describe('logSender', () => {
  it('gom 5 phút mới gửi, sự cố nặng thì gửi ngay', async () => {
    const t = setup()
    t.sender.add('a')
    await t.sender.tick()
    t.sender.add('b')
    t.wait(FLUSH_MS - 1)
    await t.sender.tick()
    expect(t.received()).toEqual(['a'])
    t.sender.add('nặng', true)
    await t.sender.tick()
    expect(t.received()).toEqual(['a', 'b', 'nặng'])
    t.sender.add('nặng 2', true)
    await t.sender.tick()
    expect(t.boxes).toHaveLength(2)
    t.wait(URGENT_GAP_MS)
    await t.sender.tick()
    expect(t.received()).toEqual(['a', 'b', 'nặng', 'nặng 2'])
  })

  it('mất mạng thì giữ lại, có mạng gửi đủ và đúng thứ tự', async () => {
    const t = setup()
    t.setOnline(false)
    t.sender.add('1', true)
    await t.sender.tick()
    t.sender.add('2')
    t.setOnline(true)
    t.wait(RETRY_MS - 1)
    await t.sender.tick()
    expect(t.boxes).toHaveLength(0)
    t.wait(1)
    await t.sender.tick()
    expect(t.received()).toEqual(['1', '2'])
    expect(t.sender.pending()).toBe(0)
  })

  it('nhiều chữ thì chia thành nhiều tin, mỗi tin vừa 4 KB, không mất dòng nào', async () => {
    const t = setup()
    const lines = Array.from({ length: 80 }, (_, i) => `${i} ${randomBytes(80).toString('hex')}`)
    for (const line of lines) t.sender.add(line)
    await t.sender.tick()
    expect(t.boxes.length).toBeGreaterThan(1)
    expect(Math.max(...t.boxes.map((box) => box.length))).toBeLessThanOrEqual(4_096)
    expect(t.received()).toEqual(lines)
  })

  it('gần hết số tin trong ngày thì chỉ còn gửi sự cố nặng, rồi thôi hẳn', async () => {
    const t = setup()
    for (let i = 0; i < MAX_PER_DAY + 20; i++) {
      t.sender.add(`thường ${i}`)
      t.wait(FLUSH_MS / 5)
      await t.sender.tick()
      t.wait(FLUSH_MS / 5)
      await t.sender.tick()
      t.wait((FLUSH_MS * 3) / 5 - 200_000 + 20_000)
      await t.sender.tick()
    }
    expect(t.boxes.length).toBeLessThanOrEqual(MAX_PER_DAY - KEEP_FOR_URGENT)
    const before = t.boxes.length
    t.sender.add('nặng', true)
    t.wait(RETRY_MS)
    await t.sender.tick()
    expect(t.boxes.length).toBeGreaterThan(before)
  })
})
