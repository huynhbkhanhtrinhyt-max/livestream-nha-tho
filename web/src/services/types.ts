// Interface chung cho service giả (mock) và service thật. Hai bản phải cùng chữ ký.
// Xem .claude/rules/mock-strategy.md
import type {
  Dashboard,
  DeviceReport,
  LockedInfo,
  PlaybackMode,
  PlayerState,
  RestreamTarget,
  ServerToViewerMessage,
  ViewerHello,
} from '@shared/protocol'

// ---------- Trang xem (TV) ----------

export interface ViewerConnection {
  reportStatus(playback: PlaybackMode, state: PlayerState): void
  close(): void
}

export interface ViewerService {
  /** Mở kết nối, gửi lời chào (tầng + loại thiết bị) và nhận sự kiện từ server. */
  connect(hello: Omit<ViewerHello, 'type'>, onMessage: (msg: ServerToViewerMessage) => void): ViewerConnection
}

// ---------- Trang điều khiển ----------

export type LoginResult =
  | { ok: true; isMainPc: boolean; deviceName: string }
  | { ok: false; reason: 'locked'; locked: LockedInfo }
  | { ok: false; reason: 'pin-required' | 'wrong-pin' | 'too-many' | 'error'; message: string }

export type RevokeReason = 'takeover' | 'expired' | 'shutdown'

export interface ControlService {
  /** Vào lại phiên cũ (token trong sessionStorage) nếu còn hiệu lực. */
  resume(): Promise<LoginResult | null>
  /** Máy chính gọi không cần PIN; máy khác phải có PIN. */
  login(input: { pin?: string; deviceName: string }): Promise<LoginResult>
  takeover(deviceName: string): Promise<LoginResult>
  logout(): Promise<void>
  subscribeDashboard(onData: (d: Dashboard) => void, onRevoked: (reason: RevokeReason) => void): () => void
  startStream(): Promise<void>
  stopStream(): Promise<void>
  setScene(sceneName: string): Promise<void>
  launchObs(): Promise<void>
  showTicker(text: string, repeat: number): Promise<void>
  hideTicker(): Promise<void>
  startRestream(target: RestreamTarget): Promise<void>
  stopRestream(target: RestreamTarget): Promise<void>
  restartTvs(): Promise<void>
  shutdownSystem(): Promise<void>
}

// ---------- Trang kiểm tra thiết bị ----------

export interface DeviceService {
  report(report: DeviceReport): Promise<void>
}

/** Lỗi có lời nhắn tiếng Việt để hiện thẳng cho người vận hành. */
export class ServiceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ServiceError'
  }
}
