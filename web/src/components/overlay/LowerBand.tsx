import type { ReactNode } from 'react'

/**
 * Dải đáy hết bề ngang cho lời và tựa đề (Daniel chốt 18/12): tối trong suốt ~65%, mép trên mờ dần cho mềm.
 * Lớp nằm trong OBS nên không làm nhoè được camera phía sau. Đơn vị cqw = % bề ngang khung (OBS: 1920 điểm ảnh).
 */
export function LowerBand({ children }: { children: ReactNode }) {
  return (
    <div
      className="absolute inset-x-0 bottom-0 flex flex-col items-center px-[3cqw] pt-[3.4cqw] pb-[2.2cqw]"
      style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,.62) 32%, rgba(0,0,0,.72) 100%)' }}
    >
      {children}
    </div>
  )
}
