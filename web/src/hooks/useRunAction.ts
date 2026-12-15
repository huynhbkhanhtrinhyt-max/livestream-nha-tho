import { useCallback, useState } from 'react'
import { toast } from 'sonner'

/**
 * Chạy một thao tác của người vận hành: khoá nút trong lúc chờ, báo kết quả bằng toast.
 * Lỗi từ service (ServiceError) đã là câu tiếng Việt dễ hiểu nên hiện thẳng.
 */
export function useRunAction() {
  const [busy, setBusy] = useState<string | null>(null)

  const run = useCallback(async (key: string, action: () => Promise<void>, successMessage?: string) => {
    setBusy(key)
    try {
      await action()
      if (successMessage) toast.success(successMessage)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Có lỗi, hãy thử lại')
    } finally {
      setBusy(null)
    }
  }, [])

  return { busy, run }
}
