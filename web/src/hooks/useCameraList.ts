import { useEffect, useState } from 'react'
import { cameraOptions, type CameraOption } from '@/lib/cameraLenses'

/** Các camera của điện thoại. Trình duyệt chỉ cho biết tên sau khi đã cho phép dùng camera, nên đọc lại khi camera vừa mở. */
export function useCameraList(stream: MediaStream | null): CameraOption[] {
  const [options, setOptions] = useState<CameraOption[]>(() => cameraOptions([]))

  useEffect(() => {
    if (!stream) return
    let cancelled = false
    const load = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        if (!cancelled) setOptions(cameraOptions(devices))
      } catch {
        // Không đọc được thì vẫn có Camera sau / Camera trước.
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [stream])

  return options
}
