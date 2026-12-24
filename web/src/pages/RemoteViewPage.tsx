import { Loader2 } from 'lucide-react'
import { RemoteJoinForm } from '@/components/remote/RemoteJoinForm'
import { RemoteMessage } from '@/components/remote/RemoteMessage'
import { RemotePlayer } from '@/components/remote/RemotePlayer'
import { useRemoteSeat } from '@/hooks/useRemoteSeat'

/** Trang "/xem/<mã>": người ở xa xem live qua internet (Daniel chốt 24/12). Chỉ có hình, không điều khiển được gì. */
export default function RemoteViewPage({ code }: { code: string }) {
  const { token, seat, online, resolution, lost, error, busy, join, leave, cancel, reportQuality } = useRemoteSeat(code)

  const cancelButton = (
    <button type="button" className="h-12 rounded-xl bg-white/10 px-6 text-base font-semibold hover:bg-white/20" onClick={cancel}>
      Huỷ tham gia
    </button>
  )

  if (!token) return <RemoteJoinForm busy={busy} error={error} onJoin={(name, password) => void join(name, password)} />
  switch (seat) {
    case 'watching':
      return <RemotePlayer key={resolution} token={token} online={online} lost={lost} onQuality={reportQuality} />
    case 'waiting':
      return (
        <RemoteMessage title="Đang chờ nhà thờ cho vào xem…" text="Cứ để trang này mở. Được cho vào là hình tự hiện.">
          <Loader2 className="size-7 animate-spin text-zinc-400" />
          {cancelButton}
        </RemoteMessage>
      )
    case 'full':
      return (
        <RemoteMessage title="Đã đủ người xem" text="Cứ để trang này mở, có chỗ trống là tự vào lại.">
          {cancelButton}
        </RemoteMessage>
      )
    case 'removed':
      return (
        <RemoteMessage title="Bạn đã rời buổi xem" text="Nhà thờ đã cho bạn ra, hoặc đã đổi link mới.">
          <button type="button" className="h-12 rounded-xl bg-[#c62828] px-6 text-base font-semibold hover:bg-[#b71c1c]" onClick={leave}>
            Xem lại
          </button>
        </RemoteMessage>
      )
    default:
      return (
        <RemoteMessage title="Đang kết nối…" text={lost ? 'Chưa nối được nhà thờ, đang tự thử lại. Kiểm tra mạng của bạn.' : 'Chờ vài giây.'}>
          {cancelButton}
        </RemoteMessage>
      )
  }
}
