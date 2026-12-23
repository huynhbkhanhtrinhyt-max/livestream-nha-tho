import { useEffect, useState } from 'react'
import { cameraOptions, readLensLimits, type CameraOption, type LensLimits } from '@/lib/cameraLenses'

/** Các camera của điện thoại và giới hạn từng ống kính. Trình duyệt chỉ cho biết tên sau khi đã cho phép dùng camera, nên đọc lại khi camera vừa mở. */
export function useCameraList(stream: MediaStream | null): { options: CameraOption[]; lenses: LensLimits[] } {
  const [list, setList] = useState<{ options: CameraOption[]; lenses: LensLimits[] }>(() => ({ options: cameraOptions([]), lenses: [] }))

  useEffect(() => {
    if (!stream) return
    let cancelled = false
    const load = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        if (!cancelled) setList({ options: cameraOptions(devices), lenses: readLensLimits(devices) })
      } catch {
        // Không đọc được thì vẫn có Camera sau / Camera trước.
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [stream])

  return list
}
