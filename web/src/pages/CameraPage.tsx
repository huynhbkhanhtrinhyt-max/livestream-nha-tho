import { useLayoutEffect, useState } from 'react'
import { Video } from 'lucide-react'
import { CameraLimits } from '@/components/camera/CameraLimits'
import { CameraOptions } from '@/components/camera/CameraOptions'
import { CameraPreview } from '@/components/camera/CameraPreview'
import { LimitNotice } from '@/components/camera/LimitNotice'
import { ZoomControl } from '@/components/camera/ZoomControl'
import { useCameraInfo } from '@/hooks/useCameraInfo'
import { useCameraList } from '@/hooks/useCameraList'
import { useCameraReport } from '@/hooks/useCameraReport'
import { useCameraSender, type SendState } from '@/hooks/useCameraSender'
import { useCameraZoom } from '@/hooks/useCameraZoom'
import { useWakeLock } from '@/hooks/useWakeLock'
import { findFastLens, type CameraChoice } from '@/lib/cameraLenses'
import { clampQuality, FAST_RATE, formatFrameSize, limitQuality, toCameraMode, type FrameRate, type Quality } from '@/lib/cameraQuality'
import type { NetworkQuality } from '@/lib/whipPublisher'

const STATE_TEXT: Record<SendState, string> = {
  idle: 'Chưa gửi hình',
  connecting: 'Đang nối với máy chính…',
  sending: 'Đang gửi',
  retrying: 'Mất kết nối, đang thử lại…',
  reopening: 'Camera bị tạm dừng, đang mở lại…',
}
const NETWORK_TEXT: Record<NetworkQuality, string> = { good: 'Tốt', slow: 'Chậm', bad: 'Yếu, lại gần wifi hơn' }

/** Trang "/camera/<token>" mở trên điện thoại: gửi hình + tiếng tới máy chính làm 1 nguồn camera. */
export default function CameraPage({ token }: { token: string }) {
  const { info, error: infoError, link } = useCameraInfo(token)
  const [camera, setCamera] = useState<CameraChoice>('environment')
  const [quality, setQuality] = useState<Quality>('720')
  const [rate, setRate] = useState<FrameRate>(30)
  const [withAudio, setWithAudio] = useState(false)
  // Link đã bị xoá trên máy chính: thôi gửi (máy chính đã ngắt hình của điện thoại này).
  const maxQuality = info?.maxQuality ?? null
  const sender = useCameraSender(token, { camera, quality, rate, withAudio, maxQuality, linkGone: link === 'gone' })
  const { options: cameras, lenses } = useCameraList(sender.stream)
  // Ống kính đang mở chỉ quay được 30 mà ống kính khác cùng phía quay được 60: vẫn cho chọn 60, chọn thì chuyển sang ống kính đó.
  const fastLens = findFastLens(lenses, camera, FAST_RATE)
  const canFast = sender.rates.includes(60) || fastLens !== null
  const chooseRate = (next: FrameRate) => {
    if (next === 60 && !sender.rates.includes(60) && fastLens) setCamera(fastLens.value)
    setRate(next)
  }
  const zoom = useCameraZoom(sender.stream, camera)
  useWakeLock(sender.wantSend)

  useLayoutEffect(() => {
    document.documentElement.classList.add('dark')
    document.title = info ? `Camera: ${info.name}` : 'Camera'
  }, [info])

  const sending = sender.wantSend
  const chosen = clampQuality(quality, sender.qualities)
  const allowed = limitQuality(chosen, maxQuality)
  const sentSize = sender.state === 'sending' ? (sender.sentSize ?? sender.size) : null
  useCameraReport(token, { mode: sentSize && toCameraMode(sentSize), qualities: sender.qualities }, info !== null && link !== 'gone' && sender.stream !== null)
  const problem = infoError ?? sender.mediaError ?? sender.sendError
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col gap-4 bg-zinc-950 p-4 text-white">
      <h1 className="flex items-center gap-2 text-xl font-bold">
        <Video className="size-6" aria-hidden />
        Camera: {info?.name ?? '…'}
      </h1>
      <CameraPreview stream={sender.stream} onAir={info?.onAir ?? false} />
      <LimitNotice max={maxQuality} reduced={allowed !== chosen} />
      <CameraOptions
        camera={camera}
        cameras={cameras}
        quality={allowed}
        qualities={sender.qualities}
        maxQuality={maxQuality}
        rate={canFast ? rate : 30}
        rates={canFast ? [30, 60] : [30]}
        size={sender.size}
        withAudio={withAudio}
        onCamera={setCamera}
        onQuality={setQuality}
        onRate={chooseRate}
        onAudio={setWithAudio}
      />
      {sender.stream && <ZoomControl range={zoom.range} value={zoom.value} onChange={zoom.setZoom} />}
      <button
        type="button"
        disabled={!sending && (!sender.stream || link === 'gone' || (infoError !== null && info === null))}
        onClick={sending ? sender.stop : sender.start}
        className={`h-16 rounded-xl text-lg font-bold disabled:opacity-40 ${sending ? 'bg-zinc-700 text-white' : 'bg-red-600 text-white'}`}
      >
        {sending ? 'DỪNG GỬI HÌNH' : '● BẮT ĐẦU GỬI HÌNH'}
      </button>
      <p className="text-center text-base text-zinc-300" aria-live="polite">
        {STATE_TEXT[sender.state]}
        {sender.state === 'sending' && ` · Mạng: ${NETWORK_TEXT[sender.network]}`}
        {sender.sentSize && ` · ${formatFrameSize(sender.sentSize)}`}
      </p>
      {problem && (
        <p role="alert" className="rounded-lg bg-red-950 p-3 text-base text-red-200">
          {problem}
        </p>
      )}
      {sender.stream && <CameraLimits lenses={lenses} />}
      <p className="text-center text-sm text-zinc-500">Xoay ngang điện thoại, cắm sạc. Màn hình tự giữ sáng khi đang gửi.</p>
    </main>
  )
}
