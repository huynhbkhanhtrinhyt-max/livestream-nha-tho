/** Số vạch của đồng hồ tiếng trong "Kiểm tra nhanh". */
export const AUDIO_BARS = 8

/** Mức tiếng (0..1) → số vạch sáng, theo dB như đồng hồ tiếng của mixer (-50 dB → 0 vạch, 0 dB → đủ vạch). */
export function audioBars(level: number): number {
  const db = 20 * Math.log10(Math.max(level, 1e-4))
  return Math.min(AUDIO_BARS, Math.max(0, Math.round(((db + 50) / 50) * AUDIO_BARS)))
}

/** Dưới mức này (≈ -40 dB) coi như đang im lặng. */
export const SILENCE_LEVEL = 0.01
