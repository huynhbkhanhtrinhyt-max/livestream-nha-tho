import { useCallback, useEffect, useRef, useState } from 'react'
import type { CameraChoice } from '@/lib/cameraLenses'
import { clampZoom, readZoomRange, type ZoomRange } from '@/lib/cameraZoom'

/** Chrome trên Android có khi chỉ biết khoảng zoom sau khi camera chạy được một lúc: đọc lại vài lần. */
const READ_AT_MS = [0, 600, 2000, 5000]

const zoomOf = (track: MediaStreamTrack | undefined) => (track?.getSettings() as (MediaTrackSettings & { zoom?: number }) | undefined)?.zoom

/** Đổi zoom của camera đang mở. Có trình duyệt đổi luôn cỡ hình khi chỉ xin zoom: khi đó xin lại đúng cỡ cũ. */
async function applyZoom(track: MediaStreamTrack, zoom: number): Promise<void> {
  const before = track.getSettings()
  const advanced = [{ zoom } as MediaTrackConstraintSet]
  await track.applyConstraints({ advanced })
  const after = track.getSettings()
  if (before.width !== after.width || before.height !== after.height) {
    await track.applyConstraints({ width: { ideal: before.width }, height: { ideal: before.height }, advanced })
  }
}

/**
 * Zoom của camera đang mở (Daniel yêu cầu 23/12). `range` null = máy / trình duyệt không cho chỉnh. Đổi độ nét hay camera tự
 * mở lại thì giữ mức zoom đang dùng; đổi sang camera khác thì về mức mặc định của camera đó.
 */
export function useCameraZoom(stream: MediaStream | null, camera: CameraChoice) {
  const track = stream?.getVideoTracks()[0]
  const [found, setFound] = useState<{ track: MediaStreamTrack; range: ZoomRange } | null>(null)
  const range = found && found.track === track ? found.range : null
  const [wanted, setWanted] = useState<{ camera: CameraChoice; zoom: number } | null>(null)
  const zoom = wanted?.camera === camera ? wanted.zoom : null
  /** Kéo thanh gửi rất nhiều mức: chỉ xin camera 1 mức mỗi lần, xong thì nhảy tới mức mới nhất. */
  const nextRef = useRef<number | null>(null)
  const busyRef = useRef(false)

  useEffect(() => {
    if (!track) return
    const timers = READ_AT_MS.map((ms) =>
      setTimeout(() => {
        const next = readZoomRange(track)
        if (next) setFound((old) => (old?.track === track ? old : { track, range: next }))
      }, ms),
    )
    return () => timers.forEach(clearTimeout)
  }, [track])

  useEffect(() => {
    if (!track || !range || zoom === null) return
    nextRef.current = clampZoom(zoom, range)
    if (busyRef.current) return
    const work = async () => {
      busyRef.current = true
      try {
        while (nextRef.current !== null) {
          const value = nextRef.current
          nextRef.current = null
          await applyZoom(track, value)
        }
      } catch {
        // Camera vừa đóng / máy từ chối mức này: giữ hình như cũ.
      } finally {
        busyRef.current = false
      }
    }
    void work()
  }, [track, range, zoom])

  const setZoom = useCallback((value: number) => setWanted({ camera, zoom: value }), [camera])
  const value = range ? clampZoom(zoom ?? zoomOf(track) ?? range.min, range) : null
  return { range, value, setZoom }
}
