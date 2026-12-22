import { useRef } from 'react'
import { FolderOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Nút mở hộp chọn file trên máy. */
export function FileButton({ label, accept, onPick }: { label: string; accept: string; onPick: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        aria-label={label}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onPick(file)
        }}
      />
      <Button type="button" variant="outline" className="h-10" onClick={() => inputRef.current?.click()}>
        <FolderOpen /> {label}
      </Button>
    </>
  )
}
