import { useState } from 'react'
import { FloorPicker } from '@/components/viewer/FloorPicker'
import { ViewerScreen } from '@/components/viewer/ViewerScreen'
import { useTvSelection } from '@/hooks/useTvSelection'

/** Trang "/" cho TV và laptop xem live. */
export default function ViewerPage() {
  const [tv, setTv] = useTvSelection()
  const [auto] = useState(() => new URLSearchParams(window.location.search).get('auto') === '1')

  if (!tv) return <FloorPicker onPick={setTv} />
  return <ViewerScreen key={tv.id} tv={tv} auto={auto} onChangeFloor={() => setTv(null)} />
}
