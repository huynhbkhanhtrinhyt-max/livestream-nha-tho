// Mock của file tải lên cho màn chờ TV: giữ trong trình duyệt (blob:), giả lập thời gian máy chính chuyển video.
import type { StandbyState } from '@shared/protocol'
import { delay, getDashboard, update } from './mockStore'
import type { ControlService } from './types'

const IDLE = { state: 'idle', percent: 0, error: null } as const

function setStandby(patch: Partial<StandbyState>): void {
  const previous = getDashboard().standby
  for (const key of ['image', 'video', 'logo'] as const) {
    if (patch[key] !== undefined && previous[key]?.startsWith('blob:')) URL.revokeObjectURL(previous[key])
  }
  update((d) => ({ ...d, standby: { ...d.standby, ...patch } }))
}

export const mockStandby: Pick<
  ControlService,
  'uploadStandbyImage' | 'removeStandbyImage' | 'uploadStandbyVideo' | 'uploadStandbyLogo' | 'removeStandbyLogo'
> = {
  async uploadStandbyImage(image) {
    await delay()
    setStandby({ image: URL.createObjectURL(image), video: null, job: IDLE })
  },
  async removeStandbyImage() {
    await delay()
    setStandby({ image: null, video: null, job: IDLE })
  },
  async uploadStandbyVideo(video) {
    await delay()
    const url = URL.createObjectURL(video)
    const convert = async () => {
      for (const percent of [0, 35, 70]) {
        setStandby({ job: { state: 'converting', percent, error: null } })
        await delay(700)
      }
      setStandby({ image: null, video: url, job: IDLE })
    }
    void convert()
  },
  async uploadStandbyLogo(image) {
    await delay()
    setStandby({ logo: URL.createObjectURL(image) })
  },
  async removeStandbyLogo() {
    await delay()
    setStandby({ logo: null })
  },
}
