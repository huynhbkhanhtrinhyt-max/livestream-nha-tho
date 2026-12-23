import { WifiOff } from 'lucide-react'
import { LAUNCHER_NAME } from '@/config'

/** Máy chính im quá lâu: số liệu bên dưới là số cũ, không được để người vận hành tưởng vẫn đang ổn (sửa 24/12). */
export function LinkLostBanner({ isMainPc }: { isMainPc: boolean }) {
  return (
    <div role="alert" className="sticky top-16 z-30 flex items-start gap-3 bg-red-600 px-4 py-3 text-white shadow-md">
      <WifiOff className="mt-0.5 size-5 shrink-0" />
      <div>
        <p className="font-bold">{isMainPc ? 'Phần mềm live không trả lời' : 'Mất kết nối với máy chính'}</p>
        <p className="text-sm text-pretty">
          Số liệu bên dưới là số cũ. TV đang xem có thể vẫn có hình.{' '}
          {isMainPc
            ? `Chờ vài giây; không tự hết thì bấm đúp biểu tượng "${LAUNCHER_NAME}" để mở lại.`
            : 'Kiểm tra wifi của máy này, có mạng lại là tự nối. Không được thì báo người ở máy chính.'}
        </p>
      </div>
    </div>
  )
}
