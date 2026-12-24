// WHIP (WebRTC) gửi hình + tiếng từ điện thoại tới server qua https. Server kiểm link rồi chuyển tiếp tới MediaMTX.
// Không STUN/TURN vì chỉ chạy trong mạng nội bộ. Non-trickle: chờ ICE tối đa 2 giây rồi gửi offer 1 lần.
import type { SendSettings } from './cameraQuality'
import { OFFER_MAX_MS, withTimeout } from './withTimeout'

export class WhipError extends Error {
  constructor(
    readonly status: number,
    readonly serverMessage?: string,
  ) {
    super(`WHIP trả mã ${status}`)
    this.name = 'WhipError'
  }
}

export interface WhipSession {
  pc: RTCPeerConnection
  stop(): void
}

export type NetworkQuality = 'good' | 'slow' | 'bad'

const ICE_GATHER_MAX_MS = 2000
const DISCONNECTED_MAX_MS = 5000

/** Đưa codec H264 lên đầu (MediaMTX/OBS xử lý nhẹ nhất), giữ nguyên thứ tự còn lại. */
export function preferH264<T extends { mimeType: string }>(codecs: T[]): T[] {
  const isH264 = (codec: T) => codec.mimeType.toLowerCase() === 'video/h264'
  return [...codecs.filter(isH264), ...codecs.filter((codec) => !isH264(codec))]
}

/** Mạng tốt/chậm/yếu theo thời gian đi-về tới máy chủ (ms). Chưa đo được thì coi là tốt. */
export function rateNetwork(rttMs: number | null): NetworkQuality {
  if (rttMs === null || rttMs < 150) return 'good'
  return rttMs < 400 ? 'slow' : 'bad'
}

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

async function readError(res: Response): Promise<string | undefined> {
  try {
    const body: unknown = await res.json()
    if (typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string') return body.error
  } catch {
    // body không phải JSON
  }
  return undefined
}

/** Đổi trần tốc độ + thu nhỏ hình của 1 đường gửi, kể cả khi đang gửi (không ngắt hình). Trình duyệt từ chối thì giữ như cũ. */
async function applyToSender(sender: RTCRtpSender, { maxBitrate, scaleDown }: SendSettings): Promise<void> {
  const parameters = sender.getParameters()
  parameters.encodings = [{ ...(parameters.encodings[0] ?? {}), maxBitrate, scaleResolutionDownBy: scaleDown }]
  await sender.setParameters(parameters).catch(() => undefined)
}

/** Người vận hành giảm / mở lại độ nét lúc đang gửi. */
export async function applySendSettings(pc: RTCPeerConnection, settings: SendSettings): Promise<void> {
  const sender = pc.getSenders().find((s) => s.track?.kind === 'video')
  if (sender) await applyToSender(sender, settings)
}

/**
 * Bắt đầu gửi `stream` tới `url` (vd `/whip/<token>`). Ném `WhipError` khi máy chủ từ chối.
 * Sau khi nối, mất kết nối quá 5 giây (hoặc hỏng) thì gọi `onFail`.
 */
export async function startWhip(url: string, stream: MediaStream, onFail: () => void, settings?: SendSettings): Promise<WhipSession> {
  const pc = new RTCPeerConnection({ iceServers: [] })
  let location: string | null = null
  let stopped = false
  let disconnectTimer: ReturnType<typeof setTimeout> | undefined
  const fail = () => {
    if (!stopped) onFail()
  }

  for (const track of stream.getTracks()) {
    const transceiver = pc.addTransceiver(track, { direction: 'sendonly', streams: [stream] })
    if (track.kind !== 'video') continue
    const capabilities = RTCRtpSender.getCapabilities?.('video')
    if (capabilities && transceiver.setCodecPreferences) transceiver.setCodecPreferences(preferH264(capabilities.codecs))
    if (settings) await applyToSender(transceiver.sender, settings)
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
    if (location) void fetch(location, { method: 'DELETE', keepalive: true }).catch(() => undefined)
  }

  try {
    await pc.setLocalDescription(await pc.createOffer())
    await waitIceGathering(pc)
    const { header, answer } = await withTimeout(OFFER_MAX_MS, async (signal) => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/sdp' },
        body: pc.localDescription?.sdp ?? '',
        signal,
      })
      if (!res.ok) throw new WhipError(res.status, await readError(res))
      return { header: res.headers.get('Location'), answer: await res.text() }
    })
    if (header) location = new URL(header, new URL(url, window.location.href)).toString()
    await pc.setRemoteDescription({ type: 'answer', sdp: answer })
  } catch (error) {
    stop()
    throw error
  }
  return { pc, stop }
}

/** Thời gian đi-về (ms) tới máy chủ, lấy từ cặp ICE đang dùng. null nếu chưa đo được. */
export async function readRttMs(pc: RTCPeerConnection): Promise<number | null> {
  const stats = await pc.getStats()
  let rtt: number | null = null
  stats.forEach((report: { type: string; state?: string; currentRoundTripTime?: number }) => {
    if (report.type === 'candidate-pair' && report.state === 'succeeded' && typeof report.currentRoundTripTime === 'number') {
      rtt = report.currentRoundTripTime * 1000
    }
  })
  return rtt
}

/** Cỡ hình (và số hình/giây) ĐANG GỬI thật: máy hoặc mạng đuối thì trình duyệt tự thu nhỏ, có thể thấp hơn cỡ đang quay. null nếu chưa có. */
export async function readSentSize(pc: Pick<RTCPeerConnection, 'getStats'>): Promise<{ width: number; height: number; rate?: number } | null> {
  const stats = await pc.getStats()
  let size: { width: number; height: number; rate?: number } | null = null
  stats.forEach((report: { type: string; kind?: string; frameWidth?: number; frameHeight?: number; framesPerSecond?: number }) => {
    if (report.type === 'outbound-rtp' && report.kind === 'video' && report.frameWidth && report.frameHeight) {
      size = { width: report.frameWidth, height: report.frameHeight, rate: report.framesPerSecond }
    }
  })
  return size
}
