// Trang /nen-may-chieu (cửa sổ máy chiếu của phần mềm, 29/12): nhận ảnh / video, lời, slide cần hiện từ máy chính, báo lại khi không mở được file. Mã bí mật nằm trong
// link do scripts/nen-may-chieu.ps1 mở.
import { stageViewSchema, type StageView } from '@shared/protocol'
import { BRAND_LOGO } from '@/config'

export interface BackdropService {
  /** Nhận hình hiện giờ và mỗi lần đổi. Trả hàm huỷ. */
  subscribe(key: string, onView: (view: StageView) => void): () => void
  reportBroken(key: string, url: string): Promise<void>
  /** Bài FreeShow tự chiếu đã vẽ xong (`show` = key của slide). */
  reportReady(key: string, show: string): Promise<void>
}

export const realBackdropService: BackdropService = {
  subscribe(key, onView) {
    // Mất kết nối thì EventSource tự nối lại, trong lúc đó giữ hình đang có.
    const source = new EventSource(`/api/backdrop?${new URLSearchParams({ key })}`)
    source.onmessage = (event) => {
      const view = stageViewSchema.safeParse(JSON.parse(String(event.data)))
      if (view.success) onView(view.data)
    }
    return () => source.close()
  },
  async reportBroken(key, url) {
    const body = JSON.stringify({ url })
    await fetch(`/api/backdrop/broken?${new URLSearchParams({ key })}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => {})
  },
  async reportReady(key, show) {
    const body = JSON.stringify({ show })
    await fetch(`/api/backdrop/ready?${new URLSearchParams({ key })}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => {})
  },
}

/** Dữ liệu giả: logo nhà thờ. */
export const mockBackdropService: BackdropService = {
  subscribe(_key, onView) {
    onView({ picture: { url: BRAND_LOGO, kind: 'image', loop: false, atMs: 0, running: false }, pictureOn: true, display: null })
    return () => {}
  },
  async reportBroken() {},
  async reportReady() {},
}
