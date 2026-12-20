// Interface chung cho service giả (mock) và service thật. Hai bản phải cùng chữ ký.
// Xem .claude/rules/mock-strategy.md
import type {
  AudioPatch,
  CameraView,
  Dashboard,
  DeviceReport,
  LyricsState,
  OverlayDisplay,
  PlaybackMode,
  PlayerState,
  ProjectorSettingsPatch,
  RestreamTarget,
  RevokeReason,
  ServerToStudioMessage,
  ServerToViewerMessage,
  SettingsPatch,
  SettingsView,
  StudioState,
  TickerPreset,
  TransitionKind,
  UpdateInfo,
  ViewerHello,
  ViewerQuality,
} from '@shared/protocol'

export type { RevokeReason }

// ---------- Trang xem (TV) ----------

export interface ViewerConnection {
  /** `quality`: máy tự chấm đường truyền khi đang phát (null = chưa đo được). */
  reportStatus(playback: PlaybackMode, state: PlayerState, quality: ViewerQuality | null): void
  close(): void
}

export interface ViewerService {
  /** Mở kết nối, gửi lời chào (tầng + loại thiết bị) và nhận sự kiện từ server. */
  connect(hello: Omit<ViewerHello, 'type'>, onMessage: (msg: ServerToViewerMessage) => void): ViewerConnection
}

// ---------- Trang điều khiển ----------

/** `sessionId` = mã công khai của phiên này, để biết dòng nào là "máy này" trong danh sách máy điều khiển. */
export type LoginResult =
  | { ok: true; isMainPc: boolean; deviceName: string; sessionId: string }
  | { ok: false; reason: 'pin-required' | 'wrong-pin' | 'too-many' | 'error'; message: string }

export interface ControlService {
  /** Vào lại phiên cũ (token trong sessionStorage) nếu còn hiệu lực. */
  resume(): Promise<LoginResult | null>
  /** Máy chính gọi không cần PIN; máy khác phải có PIN. */
  login(input: { pin?: string; deviceName: string }): Promise<LoginResult>
  logout(): Promise<void>
  /** Chỉ máy chính: cho một máy khác thoát khỏi điều khiển. */
  kickController(sessionId: string): Promise<void>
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
  getSettings(): Promise<SettingsView>
  saveSettings(patch: SettingsPatch): Promise<SettingsView>
  addTickerPreset(text: string): Promise<TickerPreset[]>
  removeTickerPreset(id: string): Promise<TickerPreset[]>
  /** Chọn máy trình chiếu lên hình live (null = không máy nào). */
  selectProjector(id: string | null): Promise<LyricsState>
  /** Đổi cách hiện của 1 máy: Tắt · Lời tự động · Cửa sổ nhỏ · Toàn màn hình, xoá nền xanh, vị trí, cỡ. */
  updateProjector(id: string, patch: ProjectorSettingsPatch): Promise<LyricsState>
  /** Gỡ máy đã mất nối khỏi bảng. */
  removeProjector(id: string): Promise<LyricsState>
  /** Ẩn / hiện lại slide đang chiếu của máy đang lên hình (máy đoán sai). */
  hideCurrentSlide(hidden: boolean): Promise<LyricsState>
  /** Tìm máy FreeShow trong wifi ngay; trả số máy đang thấy. */
  scanFreeshow(): Promise<number>
  /** Phòng phát: kéo âm lượng / tắt tiếng 1 nguồn tiếng trong OBS. */
  setAudio(name: string, patch: AudioPatch): Promise<StudioState>
  /** Phòng phát: kiểu chuyển cảnh (mờ dần 0,3 giây / cắt ngay). */
  setTransition(kind: TransitionKind): Promise<StudioState>
  /** Thêm 1 điện thoại làm camera (link https + mã QR, tự tạo cảnh trong OBS). */
  addCamera(): Promise<CameraView>
  /** Xoá điện thoại: link cũ hết dùng được, cảnh của nó trong OBS bị xoá. */
  removeCamera(id: string): Promise<void>
  /** Phòng phát đang mở: nhận mức tiếng (~8 lần/giây) + ảnh nhỏ các cảnh (1 lần/giây). Trả hàm huỷ. */
  watchStudio(onMessage: (message: ServerToStudioMessage) => void): () => void
  /** Thêm lớp "Lời bài hát" vào mọi cảnh OBS; trả số cảnh vừa thêm. */
  addLyricsToObs(): Promise<number>
}

// ---------- Ghi hình (Daniel chốt 20/12) ----------

export interface RecordService {
  /** Chỉ khi đang phát. Đóng trang này khi chưa dừng ghi (và không còn máy điều khiển nào mở) = mất bản ghi. */
  start(): Promise<void>
  /** Dừng ghi: có nơi lưu trong Cài đặt thì đã lưu; chưa có thì hiện hộp hỏi lưu ở đâu. */
  stop(): Promise<void>
  /** Chuyển bản ghi đang chờ sang thư mục này; `remember` = dùng cho các lần sau. */
  save(folder: string, remember: boolean): Promise<void>
  /** Để bản ghi trong thư mục tạm trên máy chính. */
  keepTemp(): Promise<void>
  /** Chỉ máy chính: mở Explorer ở bản ghi vừa lưu. */
  openFolder(): Promise<void>
  /** Chỉ máy chính: hộp chọn thư mục của Windows; null = bấm Huỷ. */
  pickFolder(): Promise<string | null>
}

// ---------- Cập nhật phần mềm (menu ☰ → Cài đặt) ----------

export interface UpdateService {
  /** Bản đang dùng + số thay đổi mới trên GitHub. */
  check(): Promise<UpdateInfo>
  /** Chỉ máy chính: mở cửa sổ cập nhật trên máy chính (server tắt rồi tự bật lại). */
  start(): Promise<void>
  /** Bản phần mềm server đang chạy; null = server chưa trả lời (đang tắt để cập nhật). */
  serverVersion(): Promise<string | null>
}

// ---------- Trang /loi-bai-hat (Browser Source trong OBS) ----------

export interface OverlayService {
  /** Nhận thứ cần vẽ lên hình (lời 2 dòng / ảnh slide; null = không vẽ gì). Trả hàm huỷ. */
  subscribeDisplay(onDisplay: (display: OverlayDisplay | null) => void): () => void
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
