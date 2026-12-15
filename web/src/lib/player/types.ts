/** Một cách phát (WebRTC, HLS, hoặc giả lập). usePlayer chọn driver và lo việc thử lại. */
export interface PlayerDriver {
  start(video: HTMLVideoElement, callbacks: PlayerCallbacks): Promise<() => void>
}

export interface PlayerCallbacks {
  onPlaying(): void
  /** 'offline' = server chưa có luồng (vd WHEP trả 404); 'error' = lỗi kết nối. */
  onFail(reason: 'offline' | 'error'): void
}
