import { useLayoutEffect } from 'react'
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
    document.title = isControl ? 'Điều khiển · Live Trực Tuyến' : 'Live Trực Tuyến'
  }, [isControl])

  if (isControl) return <ControlPage />
  if (path === '/kiem-tra') return <DeviceCheckPage />
  return <ViewerPage />
}
