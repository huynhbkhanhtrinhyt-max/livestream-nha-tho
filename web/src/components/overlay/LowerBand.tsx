import type { ReactNode } from 'react'

/**
 * Dải nền mờ sau lời và tựa đề (Daniel chốt 19/12, giống hộp mờ trên slide PowerPoint): đen ~55% hết bề ngang, cạnh
 * trên/dưới rõ, cách mép dưới một chút, cao vừa ôm chữ. Đơn vị cqw = % bề ngang khung (OBS: 1920 điểm ảnh).
 */
export function LowerBand({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-x-0 bottom-[3cqw] flex flex-col items-center bg-black/55 px-[4cqw] py-[1.3cqw]">
      {children}
    </div>
  )
}
