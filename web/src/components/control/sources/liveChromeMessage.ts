import { LIVE_CHROME_SOURCE, type LiveChromeResult } from '@shared/protocol'

/** Câu báo sau khi bấm "Mở Chrome cho live": đã thêm nguồn vào cảnh nào, hay OBS chưa sẵn sàng. */
export function liveChromeMessage({ source, scene }: LiveChromeResult): string {
  if (source === 'added') {
    return `Đã mở Chrome và thêm nguồn "${LIVE_CHROME_SOURCE}" (đang ẩn) vào cảnh "${scene}". Chọn video xong, bấm nút nguồn đó để chiếu.`
  }
  if (source === 'existing') {
    return `Đã mở Chrome. Cảnh "${scene}" đã có nguồn "${LIVE_CHROME_SOURCE}": chọn video xong, bấm nút nguồn đó để chiếu.`
  }
  return 'Đã mở Chrome. OBS chưa sẵn sàng nên chưa thêm nguồn: chờ OBS sẵn sàng rồi bấm lại.'
}
