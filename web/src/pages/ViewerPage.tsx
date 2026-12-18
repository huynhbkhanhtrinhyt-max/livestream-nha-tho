import { StartOverlay } from '@/components/viewer/StartOverlay'
import { ViewerScreen } from '@/components/viewer/ViewerScreen'
import { useTvSelection } from '@/hooks/useTvSelection'
import { guessDeviceName } from '@/lib/detectDevice'
import { enterFullscreen } from '@/lib/fullscreen'

/** Trang "/" cho mọi máy xem live (TV, laptop, điện thoại): mở link → nhập tên → XEM LIVE. */
export default function ViewerPage() {
  const { lastName, tv, join, leave } = useTvSelection()

  if (!tv) {
    return (
      <StartOverlay
        defaultName={lastName || guessDeviceName(navigator.userAgent, navigator.maxTouchPoints)}
        guessed={!lastName}
        onStart={(name) => {
          void enterFullscreen()
          join(name)
        }}
      />
    )
  }
  return <ViewerScreen key={tv.id} tv={tv} onLeave={leave} />
}
