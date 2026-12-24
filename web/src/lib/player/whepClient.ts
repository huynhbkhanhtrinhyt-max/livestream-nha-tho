// WHEP (WebRTC) tới MediaMTX: nhận hình + tiếng trễ < 1 giây. Trong mạng nội bộ không cần STUN; chỉ người xem từ xa mới dùng.
import { OFFER_MAX_MS, withTimeout } from '@/lib/withTimeout'
import type { FailReason } from './types'

/** MediaMTX trả mã lỗi HTTP. 404 nghĩa là chưa có ai phát (không phải lỗi). */
export class WhepError extends Error {
  constructor(readonly status: number) {
    super(`WHEP trả mã ${status}`)
    this.name = 'WhepError'
  }
}

/** Không nhận được trả lời HTTP (máy này mất wifi, máy chủ đang tắt): lỗi mạng, không phải WebRTC hỏng. */
export class WhepNetworkError extends Error {
  constructor() {
    super('Không tới được máy chủ hình')
    this.name = 'WhepNetworkError'
  }
}

/** Lỗi khi mở phiên → lý do báo player: 404 = chưa phát, 403 = chưa tới lượt xem (từ xa), mất mạng = 'network', còn lại = WebRTC hỏng. */
export function whepFailReason(error: unknown): FailReason {
  if (error instanceof WhepError) return error.status === 404 || error.status === 403 ? 'offline' : 'error'
  if (error instanceof WhepNetworkError) return 'network'
  return 'error'
}

export interface WhepSession {
  pc: RTCPeerConnection
  /** Một MediaStream gom cả hình và tiếng, gán thẳng vào video.srcObject. */
  stream: MediaStream
  stop(): void
}

export interface WhepOptions {
  /** Máy chủ STUN để tìm đường thẳng qua internet (chỉ người xem từ xa). */
  iceServers?: RTCIceServer[]
  /** Giữ sẵn chừng này hình trước khi chiếu cho đỡ khựng khi mạng 4G chập chờn (trình duyệt cũ không có thì bỏ qua). */
  bufferMs?: number
}

const ICE_GATHER_MAX_MS = 2000
const DISCONNECTED_MAX_MS = 5000

/** Chờ thu thập ICE xong (tối đa 2 giây) để gửi offer 1 lần (non-trickle). */
function waitIceGathering(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      pc.removeEventListener('icegatheringstatechange', check)
      resolve()
    }
    const check = () => {
      if (pc.iceGatheringState === 'complete') done()
    }
    const timer = setTimeout(done, ICE_GATHER_MAX_MS)
    pc.addEventListener('icegatheringstatechange', check)
  })
}

/** Gửi offer, nhận answer. fetch ném lỗi hoặc quá lâu không có trả lời HTTP → `WhepNetworkError`. */
async function postOffer(url: string, sdp: string): Promise<{ answer: string; location: string | null }> {
  try {
    return await withTimeout(OFFER_MAX_MS, async (signal) => {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: sdp, signal })
      if (!res.ok) throw new WhepError(res.status)
      const header = res.headers.get('Location')
      return { answer: await res.text(), location: header ? new URL(header, url).toString() : null }
    })
  } catch (error) {
    throw error instanceof WhepError ? error : new WhepNetworkError()
  }
}

async function deleteSession(location: string) {
  try {
    await fetch(location, { method: 'DELETE' })
  } catch {
    // MediaMTX đã tắt hoặc phiên đã hết: không cần làm gì
  }
}

/**
 * Mở phiên xem WHEP. Ném `WhepError` khi MediaMTX trả lỗi HTTP (404 = chưa phát), `WhepNetworkError` khi
 * không tới được máy chủ, lỗi khác khi WebRTC hỏng. Sau khi mở, mất kết nối thì gọi `onFail`.
 */
export async function startWhep(url: string, onFail: () => void, { iceServers = [], bufferMs }: WhepOptions = {}): Promise<WhepSession> {
  const pc = new RTCPeerConnection({ iceServers })
  const stream = new MediaStream()
  pc.addTransceiver('video', { direction: 'recvonly' })
  pc.addTransceiver('audio', { direction: 'recvonly' })
  pc.ontrack = (event) => {
    if (bufferMs !== undefined && 'jitterBufferTarget' in event.receiver) event.receiver.jitterBufferTarget = bufferMs
    stream.addTrack(event.track)
  }

  let location: string | null = null
  let stopped = false
  let disconnectTimer: ReturnType<typeof setTimeout> | undefined
  const fail = () => {
    if (!stopped) onFail()
  }

  pc.onconnectionstatechange = () => {
    clearTimeout(disconnectTimer)
    const state = pc.connectionState
    if (state === 'failed' || state === 'closed') fail()
    else if (state === 'disconnected') disconnectTimer = setTimeout(fail, DISCONNECTED_MAX_MS)
  }

  const stop = () => {
    if (stopped) return
    stopped = true
    clearTimeout(disconnectTimer)
    pc.close()
    if (location) void deleteSession(location)
  }

  try {
    await pc.setLocalDescription(await pc.createOffer())
    await waitIceGathering(pc)
    const reply = await postOffer(url, pc.localDescription?.sdp ?? '')
    location = reply.location
    await pc.setRemoteDescription({ type: 'answer', sdp: reply.answer })
  } catch (error) {
    stop()
    throw error
  }
  return { pc, stream, stop }
}
