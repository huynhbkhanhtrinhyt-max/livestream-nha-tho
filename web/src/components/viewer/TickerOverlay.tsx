import { useLayoutEffect, useRef, useState } from 'react'
import type { Ticker } from '@shared/protocol'
import { TICKER_POSITION, TICKER_SCREEN_CROSS_SECONDS } from '@/config'
import { cn } from '@/lib/utils'

interface Props {
  ticker: Ticker | null
  /** Bản thu nhỏ trong khung "Xem live" (cỡ chữ theo khung cha có class @container). */
  compact?: boolean
}

/** Chữ chạy đè lên hình, không có thanh nền. Chạy đủ số lần thì tự biến mất khỏi màn hình. */
export function TickerOverlay({ ticker, compact = false }: Props) {
  const [finishedId, setFinishedId] = useState<string | null>(null)
  if (!ticker || finishedId === ticker.id) return null
  return <TickerRun key={ticker.id} ticker={ticker} compact={compact} onDone={() => setFinishedId(ticker.id)} />
}

function TickerRun({ ticker, compact, onDone }: { ticker: Ticker; compact: boolean; onDone: () => void }) {
  const laneRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef(onDone)
  const tickerRef = useRef(ticker)

  useLayoutEffect(() => {
    doneRef.current = onDone
    tickerRef.current = ticker
  })

  // Chỉ chạy lại khi là chữ chạy MỚI (id khác). Trang điều khiển nhận lại cùng chữ chạy mỗi 2 giây (bản sao mới),
  // nếu phụ thuộc cả object thì chữ bị kéo về đầu liên tục (giật) và không bao giờ chạy hết số lần.
  useLayoutEffect(() => {
    const lane = laneRef.current
    const text = textRef.current
    if (!lane || !text) return
    const laneWidth = lane.clientWidth
    const textWidth = text.offsetWidth
    const pxPerSecond = Math.max(60, laneWidth / TICKER_SCREEN_CROSS_SECONDS)
    const animation = text.animate(
      [{ transform: `translateX(${laneWidth}px)` }, { transform: `translateX(${-textWidth}px)` }],
      { duration: ((laneWidth + textWidth) / pxPerSecond) * 1000, iterations: tickerRef.current.repeat, easing: 'linear' },
    )
    animation.onfinish = () => doneRef.current()
    return () => animation.cancel()
  }, [ticker.id])

  return (
    <div
      ref={laneRef}
      className={cn(
        'pointer-events-none absolute inset-x-0 z-20 overflow-hidden',
        TICKER_POSITION === 'top' ? 'top-[5%]' : 'bottom-[8%]',
      )}
    >
      <div
        ref={textRef}
        className={cn(
          'inline-block rounded-full bg-black/40 font-bold whitespace-nowrap text-white will-change-transform',
          compact ? 'px-3 py-1' : 'px-6 py-2',
        )}
        style={{
          fontSize: compact ? 'clamp(11px, 3.2cqw, 28px)' : 'clamp(28px, 3.2vw, 56px)',
          textShadow: '0 2px 6px rgba(0,0,0,.9)',
          transform: 'translateX(100vw)',
        }}
      >
        {ticker.text}
      </div>
    </div>
  )
}
