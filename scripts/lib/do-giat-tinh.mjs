// Phần tính của do-giat.mjs: so từng khung hình liền nhau quanh 1 lần đổi bài. Khung là ảnh nhỏ rgb24.
const BEFORE_MS = 200
const AFTER_MS = 3_500
/** Hai khung khác nhau dưới chừng này (0–255, trung bình cả hình) coi như đứng yên: nhiễu do nén hình. */
const STILL = 0.25
/** Lần đổi êm thì không khung nào ăn quá chừng này của cả chặng đổi. Mờ dần 0,3 giây ở 30 hình/giây: khung lớn nhất ~17%. */
const CUT_PERCENT = 45
const FLASH_FRAMES = 12

const mean = (pixels) => {
  let sum = 0
  for (let i = 0; i < pixels.length; i += 3) sum += pixels[i] + pixels[i + 1] + pixels[i + 2]
  return sum / pixels.length
}
const distance = (a, b) => {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i])
  return sum / a.length
}

export function analyse(all, clickMs) {
  const frames = all.filter(({ at }) => at >= clickMs - BEFORE_MS && at <= clickMs + AFTER_MS)
  if (frames.length < 10) throw new Error('Không quay được đoạn đổi bài')
  const first = frames[0].pixels
  const last = frames.at(-1).pixels
  const steps = frames.map(({ pixels }, i) => (i === 0 ? 0 : distance(pixels, frames[i - 1].pixels)))
  const whole = Math.max(distance(first, last), 1)
  const at = (i) => Math.round(frames[i].at - clickMs)

  // Chặng đổi: tới lúc hình giống hẳn bài mới; chữ chạy hiệu ứng, video nền sau đó không tính.
  const away = frames.map(({ pixels }) => distance(pixels, first))
  const start = Math.max(1, away.findIndex((value) => value > Math.max(STILL * 4, whole * 0.04)))
  let end = frames.findIndex((_, i) => i > start && away[i] >= whole * 0.9)
  if (end < 0) end = frames.length - 1

  // Loé: hình nhảy đi rồi quay lại gần đúng hình trước đó trong vài khung.
  let flashes = 0
  for (let i = 1; i < frames.length - 1; i++) {
    if (steps[i] < Math.max(3, whole * 0.15)) continue
    const before = frames[i - 1].pixels
    for (let k = i + 1; k < Math.min(frames.length, i + FLASH_FRAMES); k++) {
      if (distance(frames[k].pixels, before) > steps[i] * 0.35) continue
      flashes++
      i = k
      break
    }
  }
  const [lightFirst, lightLast] = [mean(first), mean(last)]
  const dark = Math.min(lightFirst, lightLast) * 0.35
  const black = Math.min(lightFirst, lightLast) < 8 ? 0 : frames.filter(({ pixels }) => mean(pixels) < dark).length

  // Khựng: đang đổi dở mà hình đứng lại. Qua nửa chặng rồi thì không tính: đó là chữ của slide mới chờ tới lượt chạy hiệu ứng.
  let stall = 0
  let since = start
  for (let i = start + 1; i <= end && away[i] < whole * 0.5; i++) {
    if (steps[i] < STILL) stall = Math.max(stall, frames[i].at - frames[since].at)
    else since = i
  }
  const gap = Math.round(Math.max(...frames.slice(1).map((frame, i) => frame.at - frames[i].at)))
  const cut = Math.round((100 * Math.max(...steps)) / Math.max(whole, ...away))
  const around = Math.max(0, start - 3)
  const every = Math.max(1, Math.ceil((end - around + 6) / 32))
  const strip = frames.slice(around, end + 6).filter((_, i) => i % every === 0).map(({ pixels }) => pixels)
  return { start: at(start), end: at(end), cut, flashes, black, stall: Math.round(stall), gap, bad: cut > CUT_PERCENT || flashes > 0 || black > 0 || stall > 150 || gap > 100, strip }
}
