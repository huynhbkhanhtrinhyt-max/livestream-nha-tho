import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** Ảnh mã QR (data URL) của 1 đoạn chữ; thư viện đóng gói sẵn, không cần internet. Chưa tạo xong thì null. */
export function useQrCode(text: string, width = 320): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!text) return
    let cancelled = false
    const make = async () => {
      const next = await QRCode.toDataURL(text, { margin: 1, width })
      if (!cancelled) setUrl(next)
    }
    void make()
    return () => {
      cancelled = true
    }
  }, [text, width])

  return text ? url : null
}
