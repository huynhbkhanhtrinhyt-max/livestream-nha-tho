import { useLayoutEffect } from 'react'
import { APP_NAME, BACKDROP_TITLE, BRAND_FAVICON, CONTROL_TITLE } from '@/config'
import { applyTheme, savedTheme } from '@/lib/theme'
import BackdropPage from '@/pages/BackdropPage'
import CameraPage from '@/pages/CameraPage'
import CameraViewPage from '@/pages/CameraViewPage'
import ControlPage from '@/pages/ControlPage'
import DeviceCheckPage from '@/pages/DeviceCheckPage'
import LyricsOverlayPage from '@/pages/LyricsOverlayPage'
import RemoteViewPage from '@/pages/RemoteViewPage'
import ViewerPage from '@/pages/ViewerPage'

const path = window.location.pathname.replace(/\/+$/, '') || '/'

/**
 * Các trang: "/" (TV xem live), "/dieu-khien" (người vận hành), "/kiem-tra" (kiểm tra TV),
 * "/loi-bai-hat" (lớp lời bài hát trong OBS, nền trong suốt), "/camera/<token>" (điện thoại làm camera, qua https),
 * "/xem-camera/<đường>" (hình 1 điện thoại cho Browser Source của OBS), "/xem/<mã>" (người ở xa xem qua internet),
 * "/nen-may-chieu" (cửa sổ nền trên máy chiếu khi tắt slide).
 */
export default function App() {
  const isControl = path === '/dieu-khien'
  const isBackdrop = path === '/nen-may-chieu'

  useLayoutEffect(() => {
    // Trang TV luôn nền tối; màn hình điều khiển mặc định nền sáng, người vận hành đổi được (25/12).
    applyTheme(isControl ? savedTheme() : 'dark')
    // Cửa sổ điều khiển: biểu tượng Live Nhà Thờ tìm đúng tiêu đề này trên taskbar (scripts/lib/cua-so.ps1).
    document.title = isControl ? CONTROL_TITLE : isBackdrop ? BACKDROP_TITLE : APP_NAME
    // Biểu tượng tab/cửa sổ: logo nhà thờ quanh năm (Daniel chốt 20/12).
    document.querySelector('link[rel="icon"]')?.setAttribute('href', BRAND_FAVICON)
  }, [isControl, isBackdrop])

  if (isControl) return <ControlPage />
  if (isBackdrop) return <BackdropPage />
  if (path.startsWith('/camera/')) return <CameraPage token={path.slice('/camera/'.length)} />
  if (path.startsWith('/xem-camera/')) return <CameraViewPage cameraPath={path.slice('/xem-camera/'.length)} />
  if (path.startsWith('/xem/')) return <RemoteViewPage code={path.slice('/xem/'.length)} />
  if (path === '/loi-bai-hat') return <LyricsOverlayPage />
  if (path === '/kiem-tra') return <DeviceCheckPage />
  return <ViewerPage />
}
