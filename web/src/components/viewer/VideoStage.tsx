import type { RefObject } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>
  /** Đang xem giao diện bằng dữ liệu giả: vẽ hình giả thay cho video. */
  mock: boolean
  playing: boolean
  muted?: boolean
}

/** Khung video toàn màn hình (hoặc toàn khung cha, dùng cho "Xem live" trên trang điều khiển). */
export function VideoStage({ videoRef, mock, playing, muted = false }: Props) {
  return (
    <>
      <video
        ref={videoRef}
        playsInline
        muted={muted}
        className={cn('absolute inset-0 h-full w-full bg-black object-contain', mock && 'hidden')}
      />
      {mock && playing && <MockVideo />}
    </>
  )
}

function MockVideo() {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center text-white/80"
      style={{
        backgroundImage: 'linear-gradient(120deg, #1f2937, #14532d, #7f1d1d, #1e3a8a)',
        backgroundSize: '300% 300%',
        animation: 'mock-pan 14s ease infinite',
      }}
    >
      <p className="text-[4cqw] font-bold tracking-wide">VIDEO LIVE (mô phỏng)</p>
      <p className="absolute bottom-[6%] rounded-lg bg-black/50 px-[2cqw] py-[1cqw] text-center text-[2.4cqw] leading-snug">
        Lời bài hát (làm trong OBS) sẽ nằm ở mép dưới
      </p>
    </div>
  )
}
