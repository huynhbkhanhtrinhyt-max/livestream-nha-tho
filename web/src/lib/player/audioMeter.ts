// Đo mức tiếng của luồng nhận được bằng Web Audio, chạy được cả khi thẻ video đang tắt tiếng
// (số đo audioLevel của WebRTC luôn = 0 khi không phát ra loa). Không nối ra loa nên không bị vọng tiếng.

export interface AudioMeter {
  /** Mức tiếng 0..1 (RMS); null khi chưa đo được (trình duyệt chưa cho chạy âm thanh). */
  level(): number | null
  close(): void
}

export function createAudioMeter(stream: MediaStream): AudioMeter | null {
  if (typeof AudioContext !== 'function' || stream.getAudioTracks().length === 0) return null
  const context = new AudioContext()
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
      void context.close()
    },
  }
}
