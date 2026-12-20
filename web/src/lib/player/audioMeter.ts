// Đo mức tiếng của luồng nhận được bằng Web Audio, chạy được cả khi thẻ video đang tắt tiếng
// (số đo audioLevel của WebRTC luôn = 0 khi không phát ra loa). Không nối ra loa nên không bị vọng tiếng.

export interface AudioMeter {
  /** Mức tiếng 0..1 (RMS); null khi chưa đo được (trình duyệt chưa cho chạy âm thanh). */
  level(): number | null
  close(): void
}

async function closeQuietly(context: AudioContext) {
  try {
    await context.close()
  } catch {
    // Đã đóng rồi: không cần làm gì
  }
}

function connectMeter(context: AudioContext, stream: MediaStream): AudioMeter {
  const source = context.createMediaStreamSource(stream)
  const analyser = context.createAnalyser()
  analyser.fftSize = 1024
  source.connect(analyser)
  const samples = new Float32Array(analyser.fftSize)

  const resume = async () => {
    try {
      await context.resume()
    } catch {
      // Chưa có thao tác người dùng: level() trả null, QuickCheck hiện "không đo được"
    }
  }
  void resume()

  return {
    level() {
      if (context.state !== 'running') return null
      analyser.getFloatTimeDomainData(samples)
      let sum = 0
      for (const value of samples) sum += value * value
      return Math.sqrt(sum / samples.length)
    },
    close() {
      source.disconnect()
      void closeQuietly(context)
    },
  }
}

/** Trả null khi máy không đo được (TV/trình duyệt cũ không tạo được AudioContext): vẫn phát bình thường. */
export function createAudioMeter(stream: MediaStream): AudioMeter | null {
  if (typeof AudioContext !== 'function' || stream.getAudioTracks().length === 0) return null
  let context: AudioContext | null = null
  try {
    context = new AudioContext()
    return connectMeter(context, stream)
  } catch {
    if (context) void closeQuietly(context)
    return null
  }
}

export interface LazyAudioMeter {
  /** Mức tiếng khi đang cần đo; không cần hoặc máy không đo được thì trả `fallback` (số đo của WebRTC). */
  level(fallback: number | null): number | null
  close(): void
}

/**
 * Chỉ tạo AudioContext khi thật sự cần mức tiếng ("Kiểm tra nhanh" trên điện thoại dọc), nên TV không tạo.
 * `wanted` được hỏi mỗi lần đo vì xoay điện thoại là đổi. Tạo lỗi thì bỏ đo hẳn, không thử lại.
 */
export function createLazyAudioMeter(create: () => AudioMeter | null, wanted: () => boolean): LazyAudioMeter {
  let meter: AudioMeter | null = null
  let tried = false
  let closed = false
  return {
    level(fallback) {
      if (closed || !wanted()) return fallback
      if (!tried) {
        tried = true
        try {
          meter = create()
        } catch {
          meter = null
        }
      }
      return meter ? meter.level() : fallback
    },
    close() {
      closed = true
      meter?.close()
      meter = null
    },
  }
}
