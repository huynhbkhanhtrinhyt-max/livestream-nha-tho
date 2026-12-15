import { useLayoutEffect } from 'react'
import { APP_NAME } from '@/config'
import { currentSeason } from '@/lib/season'
import ControlPage from '@/pages/ControlPage'
import DeviceCheckPage from '@/pages/DeviceCheckPage'
import ViewerPage from '@/pages/ViewerPage'

const path = window.location.pathname.replace(/\/+$/, '') || '/'

/** 3 trang: "/" (TV xem live), "/dieu-khien" (người vận hành), "/kiem-tra" (kiểm tra TV). */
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
  if (path === '/kiem-tra') return <DeviceCheckPage />
  return <ViewerPage />
}
