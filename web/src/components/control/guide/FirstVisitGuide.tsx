import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { STORAGE_KEYS } from '@/config'
import type { MobileTab } from '../MobileTabBar'
import { GuideTour } from './GuideTour'
import { guideSteps } from './guideSteps'

/** Trình duyệt chặn localStorage thì coi như đã xem (thà không tự hiện còn hơn lần nào mở trang cũng hiện). */
function seenBefore(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.guideSeen) !== null
  } catch {
    return true
  }
}

function rememberSeen(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.guideSeen, '1')
  } catch {
    // không lưu được thì thôi
  }
}

interface Props {
  isMainPc: boolean
  /** Lúc vừa mở trang mà đang phát sóng thì không tự hiện (khỏi che nút của người đang làm). */
  busy: boolean
  /** Người dùng bấm ☰ → Hướng dẫn sử dụng. */
  requested: boolean
  onTab: (tab: MobileTab) => void
  onClosed: () => void
}

/** Hướng dẫn sử dụng (Daniel chốt 23/12): tự hiện 1 lần trên mỗi máy, mở lại được ở menu ☰. */
export function FirstVisitGuide({ isMainPc, busy, requested, onTab, onClosed }: Props) {
  const [firstVisit, setFirstVisit] = useState(() => !busy && !seenBefore())
  const steps = useMemo(() => guideSteps(isMainPc), [isMainPc])

  const close = useCallback(() => {
    rememberSeen()
    setFirstVisit(false)
    onClosed()
    if (firstVisit) toast.info('Muốn xem lại: bấm nút ☰, chọn Hướng dẫn sử dụng')
  }, [firstVisit, onClosed])

  if (!firstVisit && !requested) return null
  return <GuideTour steps={steps} onTab={onTab} onClose={close} />
}
