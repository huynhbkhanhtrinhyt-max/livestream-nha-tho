import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OFFER_MAX_MS } from '@/lib/withTimeout'
import { startWhep, WhepError, whepFailReason, WhepNetworkError } from './whepClient'

const URL_WHEP = 'http://192.168.1.10:8889/live/whep'

/** RTCPeerConnection giả: ICE thu thập xong ngay, không nối mạng thật. */
class FakePc {
  static last: FakePc
  iceGatheringState = 'complete'
  connectionState = 'new'
  localDescription: { sdp: string } | null = null
  ontrack: unknown = null
  onconnectionstatechange: unknown = null
  close = vi.fn()
  setRemoteDescription = vi.fn(async () => {})
  constructor() {
    FakePc.last = this
  }
  addTransceiver() {}
  async createOffer() {
    return { type: 'offer', sdp: 'v=0 offer' }
  }
  async setLocalDescription(description: { sdp: string }) {
    this.localDescription = description
  }
}

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('RTCPeerConnection', FakePc)
  vi.stubGlobal('MediaStream', class {})
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

/** Chờ startWhep thất bại, trả lỗi nó ném. */
async function failure(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error('startWhep lẽ ra phải lỗi')
}

const answer = (status: number) => new Response(status === 201 ? 'v=0 answer' : '', {
  status,
  headers: status === 201 ? { Location: '/live/whep/abc' } : {},
})

describe('startWhep', () => {
  it('mất wifi (fetch ném lỗi) → WhepNetworkError = "network", đóng kết nối', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const error = await failure(startWhep(URL_WHEP, vi.fn()))
    expect(error).toBeInstanceOf(WhepNetworkError)
    expect(whepFailReason(error)).toBe('network')
    expect(FakePc.last.close).toHaveBeenCalledOnce()
  })

  it('wifi rớt lúc máy chủ chưa trả lời (fetch treo) → "network" sau thời gian chờ, không kẹt "Đang kết nối" (sửa 24/12)', async () => {
    vi.useFakeTimers()
    try {
      let signal: AbortSignal | undefined
      fetchMock.mockImplementation((_url: string, init: RequestInit) => {
        signal = init.signal ?? undefined
        return new Promise(() => {})
      })
      const pending = failure(startWhep(URL_WHEP, vi.fn()))
      await vi.advanceTimersByTimeAsync(OFFER_MAX_MS)
      expect(whepFailReason(await pending)).toBe('network')
      expect(signal?.aborted).toBe(true)
      expect(FakePc.last.close).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('404 = chưa phát ("offline"); mã lỗi khác = WebRTC hỏng ("error")', async () => {
    fetchMock.mockResolvedValueOnce(answer(404))
    expect(whepFailReason(await failure(startWhep(URL_WHEP, vi.fn())))).toBe('offline')
    fetchMock.mockResolvedValueOnce(answer(500))
    const error = await failure(startWhep(URL_WHEP, vi.fn()))
    expect(error).toBeInstanceOf(WhepError)
    expect(whepFailReason(error)).toBe('error')
  })

  it('nối WebRTC hỏng sau khi máy chủ đã trả lời → "error", huỷ phiên trên máy chủ', async () => {
    fetchMock.mockResolvedValueOnce(answer(201)).mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal(
      'RTCPeerConnection',
      class extends FakePc {
        setRemoteDescription = vi.fn(async () => {
          throw new DOMException('SDP sai', 'InvalidAccessError')
        })
      },
    )
    const error = await failure(startWhep(URL_WHEP, vi.fn()))
    expect(whepFailReason(error)).toBe('error')
    expect(fetchMock).toHaveBeenLastCalledWith('http://192.168.1.10:8889/live/whep/abc', { method: 'DELETE' })
  })

  it('nối được → trả phiên, chưa gọi onFail', async () => {
    fetchMock.mockResolvedValueOnce(answer(201))
    const onFail = vi.fn()
    const session = await startWhep(URL_WHEP, onFail)
    expect(FakePc.last.setRemoteDescription).toHaveBeenCalledWith({ type: 'answer', sdp: 'v=0 answer' })
    expect(onFail).not.toHaveBeenCalled()
    session.stop()
    expect(FakePc.last.close).toHaveBeenCalledOnce()
  })
})
