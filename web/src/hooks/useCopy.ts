import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { copyText } from '@/lib/copyText'

/** Sao chép 1 đoạn chữ, chạy cả trên điện thoại mở qua http://IP. `copied`: vừa chép xong (2 giây) để nút đổi thành dấu ✓. */
export function useCopy(text: string) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = async () => {
    if (await copyText(text)) {
      setCopied(true)
      toast.success('Đã sao chép')
    } else {
      toast.error('Không sao chép được. Hãy bôi đen link để chép tay.')
    }
  }

  return { copied, copy }
}
