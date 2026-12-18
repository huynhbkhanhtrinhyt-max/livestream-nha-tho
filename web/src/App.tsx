import { useLayoutEffect } from 'react'
import { APP_NAME } from '@/config'
import { currentSeason } from '@/lib/season'
import CameraPage from '@/pages/CameraPage'
import CameraViewPage from '@/pages/CameraViewPage'
import ControlPage from '@/pages/ControlPage'
import DeviceCheckPage from '@/pages/DeviceCheckPage'
import LyricsOverlayPage from '@/pages/LyricsOverlayPage'
import ViewerPage from '@/pages/ViewerPage'

const path = window.location.pathname.replace(/\/+$/, '') || '/'

/**
 * Các trang: "/" (TV xem live), "/dieu-khien" (người vận hành), "/kiem-tra" (kiểm tra TV),
 * "/loi-bai-hat" (lớp lời bài hát trong OBS, nền trong suốt), "/camera/<token>" (điện thoại làm camera, qua https),
 * "/xem-camera/<đường>" (hình 1 điện thoại cho Browser Source của OBS).
 */
export default function App() {
  const isControl = path === '/dieu-khien'

  useLayoutEffect(() => {
    // Trang TV nền tối; trang điều khiển nền sáng như mẫu shadcn dashboard.
    document.documentElement.classList.toggle('dark', !isControl)
    document.title = isControl ? `Điều khiển · ${APP_NAME}` : APP_NAME
    // Biểu tượng tab/cửa sổ theo mùa: ngôi sao (Giáng sinh) hoặc nhà thờ (ngày thường).
    const icon = currentSeason() === 'christmas' ? '/favicon.svg' : '/favicon-church.svg'
    document.querySelector('link[rel="icon"]')?.setAttribute('href', icon)
  }, [isControl])

  if (isControl) return <ControlPage />
  if (path.startsWith('/camera/')) return <CameraPage token={path.slice('/camera/'.length)} />
  if (path.startsWith('/xem-camera/')) return <CameraViewPage cameraPath={path.slice('/xem-camera/'.length)} />
  if (path === '/loi-bai-hat') return <LyricsOverlayPage />
  if (path === '/kiem-tra') return <DeviceCheckPage />
  return <ViewerPage />
}
