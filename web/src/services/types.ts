// Interface chung cho service giả (mock) và service thật. Hai bản phải cùng chữ ký, xem .claude/rules/mock-strategy.md
import type {
  AudioPatch,
  CameraQuality,
  CameraView,
  Dashboard,
  DeviceReport,
  GoLiveResult,
  HdmiSettingsPatch,
  LiveChromeResult,
  LocalSettingsPatch,
  LyricsState,
  OverlayDisplay,
  PlaybackMode,
  PlayerState,
  ProjectorSettingsPatch,
  RemoteBeat,
  RemoteJoinBody,
  RemoteJoined,
  RemoteQuality,
  RemoteRoute,
  RemoteResolution,
  RestreamTarget,
  RevokeReason,
  ServerToStudioMessage,
  ServerToViewerMessage,
  SettingsPatch,
  SettingsView,
  SlideSource,
  SlideStep,
  SourceZoomBody,
  StreamVariant,
  StudioState,
  TickerPreset,
  UpdateInfo,
  ViewerHello,
  ViewerQuality,
} from '@shared/protocol'
import type { PreviewFrame } from '@shared/previewFrame'
import type { MediaControls } from './mediaControls'
export type { RevokeReason }

// ---------- Trang xem (TV) ----------

export interface ViewerConnection {
  /** `quality`: máy tự chấm đường truyền khi đang phát (null = chưa đo được). `variant`: bản đầy đủ / bản nhẹ 480p. `delayMs`: chậm mấy mili giây. */
  reportStatus(playback: PlaybackMode, state: PlayerState, quality: ViewerQuality | null, variant: StreamVariant, delayMs: number | null): void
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

export interface ControlService extends MediaControls {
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
  /** Cho 1 thiết bị xem live (`TvPresence.connId`) nhảy về hiện tại; null = mọi thiết bị đang trễ. */
  sendToLive(connId: string | null): Promise<GoLiveResult>
  /** Đang phát thì tự dừng phát trước. */
  shutdownSystem(): Promise<void>
  /** Máy chính: trang điều khiển đang đóng (bấm X hoặc F5). Đang phát mà 10 giây không mở lại thì server tự dừng phát và tắt. */
  windowClosing(): void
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
  /** Tìm máy FreeShow trong wifi ngay; trả số máy đang thấy. */
  scanFreeshow(): Promise<number>
  /** Phòng phát: kéo âm lượng / tắt tiếng 1 nguồn tiếng trong OBS. */
  setAudio(name: string, patch: AudioPatch): Promise<StudioState>
  /** Thêm 1 điện thoại làm camera (link https + mã QR, tự thêm nguồn của nó, đang ẩn, vào cảnh đang phát). */
  addCamera(): Promise<CameraView>
  /** Xoá điện thoại: link cũ hết dùng được, nguồn của nó trong OBS bị xoá. Đang lên sóng thì từ chối. */
  removeCamera(id: string): Promise<void>
  /** Mức nét tối đa điện thoại này được gửi (null = bỏ giới hạn); điện thoại tự hạ, người quay thấy lời báo. */
  limitCamera(id: string, max: CameraQuality | null): Promise<void>
  /** Phòng phát đang mở: nhận mức tiếng (~8 lần/giây) + ảnh nhỏ các cảnh (1 lần/giây). Trả hàm huỷ. */
  watchStudio(onMessage: (message: ServerToStudioMessage) => void): () => void
  /** Thêm lớp "Lời bài hát" vào mọi cảnh OBS; trả số cảnh vừa thêm. */
  addLyricsToObs(): Promise<number>
  /** Thẻ Xem live: chỉ chiếu nguồn `id` trong cảnh đang phát (ẩn các nguồn khác). */
  showSource(id: number): Promise<void>
  /** Xoay hình nguồn `id` tới `degrees` độ (0–359); 0 = như lúc chưa xoay. */
  rotateSource(id: number, degrees: number): Promise<void>
  /** Zoom gần / xa nguồn `id` ngay trên sóng, hoặc dời chỗ nhìn. */
  zoomSource(id: number, body: SourceZoomBody): Promise<void>
  /** Mở Chrome riêng cho live trên máy chính + tự thêm nguồn "Chrome cho live" (ẩn) vào cảnh đang phát. */
  openLiveChrome(): Promise<LiveChromeResult>
  /** Hình live giật do camera USB đặt nặng: đưa về 1080p 30 hình/giây. Trả tên các camera đã giảm. */
  lightenCameras(): Promise<string[]>
  /**
   * Hình cảnh đang chọn, lấy thẳng từ OBS (trễ ~0,1 giây): ảnh JPEG, máy chính 30 hình/giây, máy khác 15. Trả hàm huỷ.
   * `onRefused`: đang phát mà OBS hụt hình nên máy chính thôi gửi, chuyển sang xem qua máy chủ hình.
   */
  watchObsPreview(onFrame: (frame: PreviewFrame) => void, onRefused: () => void): () => void
  /** Đổi ảnh nền màn chờ trên TV (ảnh đã thu nhỏ, JPEG/PNG/WebP ≤ 5 MB); TV đang ở màn chờ đổi ngay. */
  uploadStandbyImage(image: Blob): Promise<void>
  /** Đổi video nền màn chờ: nhận xong là trả về, máy chính chuyển đổi ngầm (tiến độ ở `dashboard.standby.job`). */
  uploadStandbyVideo(video: Blob): Promise<void>
  /** Đổi logo màn chờ (PNG đã thu nhỏ) / về logo nhà thờ. */
  uploadStandbyLogo(image: Blob): Promise<void>
  removeStandbyLogo(): Promise<void>
  /** Màn chờ quay về nền mặc định (bỏ cả ảnh lẫn video). */
  removeStandbyImage(): Promise<void>
  /** Link xem từ xa (thẻ FB/YT): bật (link hiện sau khoảng 1 phút), tắt, đổi link (mọi người ra hết). */
  startRemoteView(): Promise<void>
  stopRemoteView(): Promise<void>
  newRemoteLink(): Promise<void>
  /** Độ nét cho mọi người xem từ xa; đang xem thì hình tự mở lại ở độ nét mới. */
  setRemoteResolution(resolution: RemoteResolution): Promise<void>
  /** Bật / tắt duyệt: tắt thì ai có link cũng vào xem ngay, người đang chờ được vào luôn. */
  setRemoteApproval(approval: boolean): Promise<void>
  /** Cho người đang chờ vào xem. */
  admitRemote(id: string): Promise<void>
  /** Từ chối người đang chờ, hoặc cho người đang xem thoát (họ xin vào lại được). */
  removeRemote(id: string): Promise<void>
  /** Nhận slide qua mạng nội bộ, dây HDMI hay từ chính máy này. */
  setSlideSource(source: SlideSource): Promise<LyricsState>
  /** Đổi cài đặt hình HDMI: nguồn OBS, cách hiện. */
  updateHdmi(patch: HdmiSettingsPatch): Promise<LyricsState>
  /** Kiểu "Máy này": màn hình máy chiếu, cách hiện. */
  updateLocal(patch: LocalSettingsPatch): Promise<LyricsState>
  /** Chuyển slide PowerPoint / FreeShow đang chiếu trên máy chính. */
  stepSlide(step: SlideStep): Promise<void>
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

// ---------- Trang /loi-bai-hat và /xem-camera (Browser Source trong OBS) ----------

export interface OverlayService {
  /** Nhận thứ cần vẽ lên hình (lời 2 dòng / ảnh slide; null = không vẽ gì). Trả hàm huỷ. */
  subscribeDisplay(onDisplay: (display: OverlayDisplay | null) => void): () => void
  /** Trang /xem-camera/<đường>: góc xoay người vận hành đặt cho điện thoại này. Trả hàm huỷ. */
  subscribeCameraRotation(cameraPath: string, onRotation: (degrees: number) => void): () => void
}

// ---------- Trang /xem/<mã> (người ở xa xem qua internet) ----------

export interface RemoteViewerService {
  /** Xin vào xem. Sai mật khẩu, đủ người, link cũ → ném ServiceError có câu tiếng Việt. */
  join(code: string, body: RemoteJoinBody): Promise<RemoteJoined>
  /** Hỏi thăm mỗi vài giây: còn chỗ không, nhà thờ đang phát không. `null` = mất kết nối với nhà thờ. */
  beat(code: string, token: string, picture: { quality: RemoteQuality | null; route: RemoteRoute | null }): Promise<RemoteBeat | null>
  /** Tự huỷ tham gia. Báo không được thì thôi: im lặng một lúc là máy chính tự bỏ. */
  leave(code: string, token: string): Promise<void>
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
