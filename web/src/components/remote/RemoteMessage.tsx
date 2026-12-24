import type { ReactNode } from 'react'
import { BrandIcon } from '@/components/BrandIcon'

/** Màn hình chỉ có lời nhắn: đang chờ duyệt, đã được cho ra, đủ người. */
export function RemoteMessage({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-5 bg-zinc-950 p-6 text-center text-white">
      <BrandIcon className="size-14" />
      <div className="space-y-2" role="status">
        <h1 className="text-2xl font-semibold text-balance">{title}</h1>
        <p className="text-base text-balance text-zinc-400">{text}</p>
      </div>
      {children}
    </main>
  )
}
