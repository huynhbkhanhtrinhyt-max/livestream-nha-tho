// Chữ của phần ảnh / video thêm vào live (hàm thuần để test được).
import type { MediaAdded, MediaView, ObsSource } from '@shared/protocol'

/** 135 → "2:15" · 3725 → "1:02:05" */
export function clock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
  const tail = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${tail}` : `${m}:${tail}`
}

export function fileSize(bytes: number): string {
  const mb = bytes / 1024 ** 2
  if (mb >= 1024) return `${(mb / 1024).toFixed(1).replace('.', ',')} GB`
  return mb >= 1 ? `${Math.round(mb)} MB` : 'dưới 1 MB'
}

/** Tên file cho câu báo ngắn: ảnh tải từ mạng hay có tên dài cả dòng, chỉ giữ đầu và đuôi. */
export const shortName = (name: string): string => (name.length <= 30 ? name : `${name.slice(0, 18).trimEnd()}…${name.slice(-9)}`)

/** File có trong kho nhưng chưa nằm trong cảnh đang phát, cũng chưa để sẵn lúc chưa mở OBS (`prepared`): mục "Đã dùng". */
export function unusedMedia(media: MediaView[], sources: Pick<ObsSource, 'name'>[], prepared: string[] = []): MediaView[] {
  return media.filter((item) => !prepared.includes(item.id) && !sources.some((source) => source.name === item.name))
}

/** Dòng nhỏ dưới tên video. */
export function describeVideo(item: MediaView, visible: boolean, leftSeconds: number | null): string {
  if (visible && item.play?.state === 'ended') return 'Đã hết, đang đứng ở hình cuối. Bấm nguồn khác để đổi hình.'
  if (visible && item.play && leftSeconds !== null) return `${item.play.state === 'paused' ? 'Đang tạm dừng, còn' : 'Còn'} ${clock(leftSeconds)}`
  return item.seconds === null ? 'Video' : `Dài ${clock(item.seconds)}`
}

/** Video mới thêm thì tắt tiếng (29/12): nói ra, kẻo chiếu lên mới biết là không nghe gì. */
const QUIET_NOTE = ' Đang tắt tiếng, bấm nút loa để bật.'

/** Câu báo sau khi thêm xong. */
export function addedMessage(added: MediaAdded[]): string {
  return `${whatHappened(added)}${added.some(({ item }) => item.kind === 'video') ? QUIET_NOTE : ''}`
}

function whatHappened(added: MediaAdded[]): string {
  const what = added.length === 1 ? `"${shortName(added[0].item.name)}"` : `${added.length} file`
  if (added.some(({ prepared }) => prepared)) return `Đã thêm ${what}, hiện khi tắt slide.`
  if (added.some(({ scene }) => scene === null)) return `Đã lưu ${what}. OBS chưa sẵn sàng: khi OBS mở xong, bấm Thêm lại ở mục Đã dùng.`
  const showing = added.find(({ shown }) => shown)
  if (showing) return added.length === 1 ? `Đang chiếu ${what}.` : `Đã thêm ${what}, đang chiếu "${shortName(showing.item.name)}".`
  return `Đã thêm ${what}, đang ẩn.`
}
