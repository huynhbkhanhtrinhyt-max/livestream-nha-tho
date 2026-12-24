// Luật nhận ra sự cố từ số liệu đang có (hàm thuần để test được): trả danh sách sự cố ĐANG có, healthWatch lo chuyện chờ bao lâu
// mới báo và báo hết. `nang` = ảnh hưởng ngay tới người xem, gửi về máy anh Daniel liền.
import { SILENT_DB, type AudioLevel, type Dashboard } from '../../../../shared/protocol'

export interface SystemLoad {
  /** Phần trăm CPU đang dùng, null = chưa đo được. */
  cpu: number | null
  freeMemMb: number
}

export interface HealthInput {
  dashboard: Dashboard
  levels: AudioLevel[]
  load: SystemLoad
  /** Số lỗi giải mã hình camera USB OBS ghi trong 1 phút gần nhất. */
  cameraErrors: number
}

export interface Problem {
  key: string
  severity: 'nang' | 'nhe'
  /** Kéo dài chừng này mới báo, đỡ báo nhầm lúc chớp nhoáng. */
  afterMs: number
  text: string
  /** Chỉ là 1 lần xảy ra (vd TV vừa thoát): không có dòng "HẾT". */
  oneOff?: boolean
}

export const CAMERA_ERRORS_PER_MINUTE = 20
const CPU_BUSY = 90
const LOW_MEM_MB = 500
const S = 1000

function streamProblems({ obs, stream, internet, restream }: Dashboard): Problem[] {
  const found: Problem[] = []
  const add = (key: string, severity: Problem['severity'], afterMs: number, text: string) => found.push({ key, severity, afterMs, text })
  if (!stream.mediamtxUp) add('mediamtx', 'nang', 10 * S, 'Máy chủ hình không chạy: TV không xem được')
  if (obs.status === 'error') add('obs', 'nang', 10 * S, `Không điều khiển được OBS: ${obs.problem ?? 'không rõ lý do'}`)
  if (internet === 'down') add('internet', 'nhe', 0, 'Máy chính mất internet: Facebook/YouTube không lên được')
  if (internet === 'slow') add('internet', 'nhe', 60 * S, 'Internet máy chính chậm')
  for (const [target, status] of Object.entries(restream)) {
    if (status.state !== 'retrying' && status.state !== 'error') continue
    add(`mang-xa-hoi:${target}`, 'nang', 10 * S, `${target} không phát được: ${status.lastError ?? status.state}`)
  }
  if (!obs.streaming) return found
  if (!stream.online) add('khong-hinh', 'nang', 10 * S, 'OBS đang phát mà máy chủ không nhận được hình: TV về màn chờ')
  if (stream.weak) add('luong-yeu', 'nang', 10 * S, 'Hình từ OBS về máy chủ bị rơi gói nhiều')
  if (stream.lag) {
    const cameras = stream.lag.heavyCameras.map((camera) => `${camera.name} ${camera.detail}`).join(', ')
    add('giat', 'nang', 0, `Hình giật: OBS bỏ ${stream.lag.droppedPercent}% khung hình (${stream.lag.cause}), ${stream.lag.obsFps ?? '?'} hình/giây${cameras ? `, camera nặng: ${cameras}` : ''}`)
  }
  return found
}

function viewerProblems({ viewers, viewersLost, stream }: Dashboard): Problem[] {
  const found: Problem[] = viewersLost.map((viewer) => ({
    key: `tv-mat:${viewer.tvId}`, severity: 'nhe', afterMs: 0, text: `${viewer.tvName} đang xem thì mất kết nối`, oneOff: true,
  }))
  for (const viewer of viewers) {
    const add = (what: string, severity: Problem['severity'], afterMs: number, text: string) =>
      found.push({ key: `tv-${what}:${viewer.tvId}:${viewer.connectedAt}`, severity, afterMs, text: `${viewer.tvName} (${viewer.device.label}, ${viewer.playback}): ${text}` })
    if (viewer.state === 'unsupported') add('khong-ho-tro', 'nang', 5 * S, 'máy này không xem được')
    if (viewer.state === 'error') add('loi', 'nang', 20 * S, 'không ra hình')
    if (viewer.state === 'connecting' && stream.online) add('cho', 'nang', 30 * S, 'chờ mãi chưa ra hình')
    if (viewer.quality === 'weak') add('yeu', 'nhe', 20 * S, 'mạng yếu, hình giật')
  }
  return found
}

function lyricsAndCameraProblems({ lyricsDelay, lyrics, studio }: Dashboard): Problem[] {
  const found: Problem[] = []
  if (lyricsDelay) {
    const { state, machine, cause, camera } = lyricsDelay
    found.push({ key: 'loi-cham', severity: 'nang', afterMs: 5 * S, text: `Lời bài hát ${state}, máy ${machine}, có thể do ${cause}${camera ? ` (${camera.name} gửi ${camera.quality})` : ''}` })
  }
  const active = lyrics.projectors.find((projector) => projector.id === lyrics.activeId)
  if (active?.problem) found.push({ key: 'may-chieu', severity: 'nhe', afterMs: 20 * S, text: `Máy trình chiếu ${active.name}: ${active.problem}` })
  for (const camera of studio.cameras) {
    if (camera.signal !== 'weak' && camera.signal !== 'lost') continue
    const text = `${camera.name} ${camera.signal === 'lost' ? 'ngừng gửi hình' : 'mạng yếu'}${camera.onAir ? ' (ĐANG LÊN SÓNG)' : ''}`
    found.push({ key: `dien-thoai:${camera.id}`, severity: camera.onAir ? 'nang' : 'nhe', afterMs: 10 * S, text })
  }
  return found
}

function machineProblems({ dashboard, levels, load, cameraErrors }: HealthInput): Problem[] {
  const found: Problem[] = []
  const { audio } = dashboard.studio
  if (dashboard.obs.streaming && audio.length > 0) {
    if (audio.every((source) => source.muted)) found.push({ key: 'tat-tieng', severity: 'nang', afterMs: 20 * S, text: 'Mọi nguồn tiếng trong OBS đang bị tắt' })
    // Cầu nguyện thầm cũng im: chờ lâu mới báo.
    else if (!levels.some((level) => level.peakDb > SILENT_DB)) found.push({ key: 'im-tieng', severity: 'nang', afterMs: 90 * S, text: 'Không nghe tiếng nào lên sóng (mixer / soundcard?)' })
  }
  if (cameraErrors >= CAMERA_ERRORS_PER_MINUTE) {
    found.push({ key: 'camera-usb', severity: 'nang', afterMs: 0, text: `Camera USB lỗi hình (${cameraErrors} lỗi/phút): dây hoặc đầu cắm USB chập chờn` })
  }
  if (load.cpu !== null && load.cpu >= CPU_BUSY) found.push({ key: 'cpu', severity: 'nhe', afterMs: 30 * S, text: `Máy chính quá tải: CPU ${load.cpu}%` })
  if (load.freeMemMb < LOW_MEM_MB) found.push({ key: 'ram', severity: 'nhe', afterMs: 30 * S, text: `Máy chính sắp hết bộ nhớ: còn ${load.freeMemMb} MB` })
  return found
}

export function findProblems(input: HealthInput): Problem[] {
  const { dashboard } = input
  return [...streamProblems(dashboard), ...viewerProblems(dashboard), ...lyricsAndCameraProblems(dashboard), ...machineProblems(input)]
}
