// TV xem bằng HLS bị trễ dồn (đo 25/12: nghẽn mạng 7 giây 1 lần là chậm thêm 6,6 giây và giữ mãi; WebRTC thì tự về gần 0). Mạng ổn
// lại mà vẫn chậm quá mức thường thì nhảy về hiện tại (Daniel chốt 25/12). Không phát nhanh để đuổi: thử tối 24/12 bị giật.

/** Chậm hơn mức thường chừng này (giây) mới nhảy: mỗi lần nhảy là hình chớp và mất vài giây nội dung. */
export const MAX_DRIFT_S = 3
/** Phải đã tải sẵn dư chừng này (giây) sau chỗ sắp nhảy tới, liên tục vài lần đo: mạng còn nghẽn mà nhảy là khựng tiếp. */
export const SPARE_S = 1
export const STEADY_SAMPLES = 3
export const MIN_GAP_MS = 30_000

export interface LiveSample {
  /** Đang chậm hơn hình mới nhất trên máy chủ bao nhiêu giây. */
  latency: number
  /** Mức chậm bình thường của cách phát này. */
  target: number
  /** Đã tải sẵn bao nhiêu giây phía trước chỗ đang chiếu. */
  bufferAhead: number
}

/** Đo mỗi giây; trả true khi nên nhảy về hiện tại. */
export function createCatchUp(): (sample: LiveSample, now: number) => boolean {
  let steady = 0
  let lastJump = Number.NEGATIVE_INFINITY
  return ({ latency, target, bufferAhead }, now) => {
    const drift = latency - target
    steady = drift >= MAX_DRIFT_S && bufferAhead >= drift + SPARE_S ? steady + 1 : 0
    if (steady < STEADY_SAMPLES || now - lastJump < MIN_GAP_MS) return false
    steady = 0
    lastJump = now
    return true
  }
}

/** Số trễ báo cho người vận hành đổi tối đa chừng này 1 lần (dashboard cũng gửi mỗi 2 giây). */
export const DELAY_EVERY_MS = 2_000
/** Lệch quá chừng này so với trung bình (vừa nhảy về hiện tại, vừa khựng): lấy ngay số mới, không trộn với số cũ. */
const DELAY_JUMP_MS = 1_000

/** Độ trễ (ms, làm tròn 10) để hiện cho người vận hành: trung bình vài lần đo cho số khỏi nhảy lung tung. */
export function createDelayTracker(size = 5): (latencyMs: number | null, now: number) => number | null {
  let recent: number[] = []
  let shown: number | null = null
  let shownAt = 0
  const average = () => recent.reduce((sum, value) => sum + value, 0) / recent.length
  return (latencyMs, now) => {
    if (latencyMs === null) return shown
    if (recent.length > 0 && Math.abs(latencyMs - average()) > DELAY_JUMP_MS) recent = []
    recent = [...recent, latencyMs].slice(-size)
    if (shown !== null && now - shownAt < DELAY_EVERY_MS) return shown
    shownAt = now
    shown = Math.min(999_000, Math.max(0, Math.round(average() / 10) * 10))
    return shown
  }
}

const GO_LIVE = 'livestream:go-live'

/** Người vận hành bấm "Về hiện tại" cho máy này. Trả false: cách phát này không nhảy được, phải nối lại. */
export const goLive = (video: HTMLVideoElement): boolean => !video.dispatchEvent(new Event(GO_LIVE, { cancelable: true }))

/** Cách phát nào nhảy được thì đăng ký ở đây. Trả hàm huỷ. */
export function onGoLive(video: HTMLVideoElement, jump: () => void): () => void {
  const listener = (event: Event) => {
    event.preventDefault()
    jump()
  }
  video.addEventListener(GO_LIVE, listener)
  return () => video.removeEventListener(GO_LIVE, listener)
}
