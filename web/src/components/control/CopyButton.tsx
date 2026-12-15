import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { copyText } from '@/lib/copyText'

interface Props {
  text: string
  small?: boolean
  className?: string
}

/** Nút [Sao chép]: chạy cả trên điện thoại mở trang qua http://IP. */
export function CopyButton({ text, small = false, className }: Props) {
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

  return (
    <Button
      type="button"
      variant={small ? 'ghost' : 'default'}
      size={small ? 'xs' : 'lg'}
      className={className}
      onClick={() => void copy()}
      disabled={!text}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? 'Đã sao chép' : 'Sao chép'}
    </Button>
  )
}
