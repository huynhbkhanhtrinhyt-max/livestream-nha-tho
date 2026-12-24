/** Một cách phát (WebRTC, HLS, hoặc giả lập). usePlayer chọn driver và lo việc thử lại. */
export interface PlayerDriver {
  start(video: HTMLVideoElement, callbacks: PlayerCallbacks): Promise<() => void>
}

export type Level = 'good' | 'fair' | 'poor'

/** Số đo khi đang phát, cho mục "Kiểm tra nhanh" trên điện thoại. */
export interface PlayerStats {
  /** Hình mượt hay giật (theo số khung hình mỗi giây). */
  video: Level
  /** Mức tiếng 0..1 (kể cả khi đang tắt tiếng); null khi máy này không đo được (vd đường HLS). */
  audioLevel: number | null
  /** Mạng tốt hay yếu (theo tỉ lệ mất gói); null khi không đo được. */
  network: Level | null
  /** Trễ (ms) từ máy chủ tới máy này (chưa gồm OBS/camera); null khi chưa đo được. */
  latencyMs: number | null
}

/**
 * 'offline' = server chưa có luồng (vd WHEP trả 404);
 * 'network' = máy này không tới được máy chủ (mất wifi, máy chủ đang tắt): không phải WebRTC hỏng;
 * 'error' = WebRTC/HLS hỏng thật (mã lỗi HTTP khác 404, nối hình thất bại, hình đứng);
 * 'no-picture' = chắc chắn trình duyệt không giải mã được hình theo cách này (máy chủ chỉ gửi tiếng): đổi hẳn cách phát;
 * 'late-picture' = tiếng chạy một lúc mà chưa có hình (wifi yếu, hoặc TV không giải mã được): đổi tạm, sau thử lại;
 * 'frozen' = đang xem thì hình đứng hẳn mà tiếng vẫn chạy (TV TCL 24/12): nối lại, đứng lần 2 thì đổi cách phát.
 */
export type FailReason = 'offline' | 'network' | 'error' | 'no-picture' | 'late-picture' | 'frozen'

export interface PlayerCallbacks {
  onPlaying(): void
  onFail(reason: FailReason): void
  /** Gọi đều đặn khi đang phát (driver nào đo được thì gửi). */
  onStats?(stats: PlayerStats): void
  /** Lúc này có cần mức tiếng không ("Kiểm tra nhanh" trên điện thoại). Hỏi mỗi lần đo vì xoay máy là đổi. */
  wantsAudioLevel?(): boolean
  /** Trình duyệt chặn phát có tiếng: cần người bấm 1 lần ("Bấm để xem"). */
  onBlocked?(): void
}
