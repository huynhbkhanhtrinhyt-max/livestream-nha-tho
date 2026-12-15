import { useMemo, useState } from 'react'
import { Send } from 'lucide-react'
import { toTvId } from '@shared/tvList'
import { CheckList } from '@/components/devicecheck/CheckList'
import { PlaybackTest, type TestResults } from '@/components/devicecheck/PlaybackTest'
import { tvButton, tvPrimary } from '@/components/viewer/tvStyles'
import { useArrowNav } from '@/hooks/useArrowNav'
import { useTvSelection } from '@/hooks/useTvSelection'
import { currentDevice } from '@/lib/detectDevice'
import { cn } from '@/lib/utils'
import { deviceService } from '@/services/serviceFactory'

type SendState = 'idle' | 'sending' | 'sent' | 'failed'

/** Trang "/kiem-tra": mở trên từng TV trước ngày lễ để biết TV đó xem được bằng cách nào. */
export default function DeviceCheckPage() {
  useArrowNav()
  const device = useMemo(() => currentDevice(), [])
  const { lastName } = useTvSelection()
  const [results, setResults] = useState<TestResults>({})
  const [sendState, setSendState] = useState<SendState>('idle')

  const send = async () => {
    setSendState('sending')
    try {
      const tvId = lastName ? toTvId(lastName) : undefined
      await deviceService.report({ ...device, tvId, webrtcMs: results.webrtc, hlsMs: results.hls })
      setSendState('sent')
    } catch {
      setSendState('failed')
    }
  }

  return (
    <div className="min-h-svh bg-zinc-950 p-8 text-white">
      <div className="mx-auto max-w-4xl space-y-10">
        <header className="space-y-3">
          <h1 className="text-5xl font-bold">Kiểm tra thiết bị</h1>
          <p className="text-2xl text-zinc-400">
            {lastName ? `Thiết bị: ${lastName}. ` : ''}Bấm "Thử phát" rồi "Gửi kết quả về máy chính".
          </p>
        </header>
        <CheckList device={device} />
        <PlaybackTest results={results} onResult={(kind, ms) => setResults((r) => ({ ...r, [kind]: ms }))} />
        <section className="space-y-3">
          <button
            data-nav
            autoFocus
            className={cn(tvButton, tvPrimary, 'h-20 w-full text-3xl')}
            disabled={sendState === 'sending'}
            onClick={() => void send()}
          >
            <Send className="size-8" /> {sendState === 'sending' ? 'Đang gửi…' : 'Gửi kết quả về máy chính'}
          </button>
          {sendState === 'sent' && <p className="text-2xl text-green-400">Đã gửi ✓ Cảm ơn bạn!</p>}
          {sendState === 'failed' && (
            <p className="text-2xl text-red-400">Gửi không được. Kiểm tra máy chính đã bật hệ thống live chưa rồi thử lại.</p>
          )}
        </section>
      </div>
    </div>
  )
}
