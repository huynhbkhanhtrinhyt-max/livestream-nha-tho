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

export interface PlayerCallbacks {
  onPlaying(): void
  /** 'offline' = server chưa có luồng (vd WHEP trả 404); 'error' = lỗi kết nối. */
  onFail(reason: 'offline' | 'error'): void
  /** Gọi đều đặn khi đang phát (driver nào đo được thì gửi). */
  onStats?(stats: PlayerStats): void
  /** Trình duyệt chặn phát có tiếng: cần người bấm 1 lần ("Bấm để xem"). */
  onBlocked?(): void
}
