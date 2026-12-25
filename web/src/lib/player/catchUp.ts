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

/** Độ trễ để hiện cho người vận hành: số giây chẵn, chỉ đổi khi lệch hẳn (đỡ nhảy số và đỡ gửi tin liên tục). */
export function createBehindTracker(size = 5): (latencyMs: number | null) => number | null {
  const recent: number[] = []
  let shown: number | null = null
  return (latencyMs) => {
    if (latencyMs === null) return shown
    recent.push(latencyMs / 1000)
    if (recent.length > size) recent.shift()
    const average = recent.reduce((sum, value) => sum + value, 0) / recent.length
    if (shown === null || Math.abs(average - shown) > 0.75) shown = Math.min(999, Math.max(0, Math.round(average)))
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
