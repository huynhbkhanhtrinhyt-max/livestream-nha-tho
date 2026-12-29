import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ASK_TIMEOUT_MS, createReaderAsks } from './readerAsks'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const deck = { do: 'deck', id: '', stamp: '1', index: 0 } as const

describe('hỏi – trả lời với doc-powerpoint.ps1', () => {
  it('trả lời đúng câu hỏi dù về không theo thứ tự; dòng thường không phải câu trả lời', async () => {
    const lines: string[] = []
    const asks = createReaderAsks((line) => (lines.push(line), true))
    const first = asks.ask(deck)
    const second = asks.ask({ do: 'picture', id: 'C:\\Bài.pptx', stamp: '1', index: 3 })
    expect(JSON.parse(lines[1])).toEqual({ ask: 2, do: 'picture', id: 'C:\\Bài.pptx', stamp: '1', index: 3 })
    expect(asks.take({ open: true, text: '' })).toBe(false)
    expect(asks.take({ ask: 2, ok: true, picture: 'x' })).toBe(true)
    asks.take({ ask: 1, ok: true, total: 5 })
    await expect(second).resolves.toMatchObject({ picture: 'x' })
    await expect(first).resolves.toMatchObject({ total: 5 })
  })

  it('PowerPoint từ chối, không trả lời, script chưa chạy hoặc thoát: đều có câu cho người vận hành', async () => {
    const asks = createReaderAsks(() => true)
    const refused = asks.ask(deck)
    asks.take({ ask: 1, ok: false })
    await expect(refused).rejects.toThrow(/PowerPoint chưa làm được/)
    const silent = expect(asks.ask(deck)).rejects.toThrow(/PowerPoint chưa làm được/)
    await vi.advanceTimersByTimeAsync(ASK_TIMEOUT_MS)
    await silent
    const missing = asks.ask(deck)
    asks.take({ ask: 3, ok: false, why: 'Không thấy file' })
    await expect(missing).rejects.toThrow(/Xem lại thư mục/)
    const cut = asks.ask(deck)
    asks.closeAll()
    await expect(cut).rejects.toThrow(/Chờ vài giây/)
    await expect(createReaderAsks(() => false).ask(deck)).rejects.toThrow(/Chờ vài giây/)
  })
})
