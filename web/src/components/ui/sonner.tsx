import type { ReactNode } from "react"
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { cn } from "@/lib/utils"

function IconBadge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-5.5", className)}>{children}</span>
}

// Sửa tay so với bản shadcn (Daniel yêu cầu 23/12: toast to, thoáng, dễ đọc):
// - Nền tối theo lớp `.dark` của trang (25/12).
// - Không dùng next-themes, theme truyền qua props (mặc định "light").
// - `unstyled` + lớp Tailwind thay cho CSS có sẵn của sonner: sonner tự chèn CSS lúc chạy, còn bản dựng cho TV đời cũ gỡ @layer
//   (vite.config.ts) làm lệnh padding:0 của Tailwind mạnh hơn CSS đó → chữ dính viền, chỉ thấy ở bản dựng thật.
const Toaster = ({ theme = "light", ...props }: ToasterProps) => {
  return (
    <Sonner
      theme={theme}
      className="toaster group"
      closeButton
      offset={{ top: 80 }}
      mobileOffset={{ top: 76, left: 16, right: 16 }}
      icons={{
        success: <IconBadge className="bg-green-100 text-green-700"><CircleCheckIcon /></IconBadge>,
        info: <IconBadge className="bg-sky-100 text-sky-700"><InfoIcon /></IconBadge>,
        warning: <IconBadge className="bg-amber-100 text-amber-700"><TriangleAlertIcon /></IconBadge>,
        error: <IconBadge className="bg-red-100 text-red-700"><OctagonXIcon /></IconBadge>,
        loading: <IconBadge className="bg-zinc-100 text-zinc-600"><Loader2Icon className="animate-spin" /></IconBadge>,
      }}
      toastOptions={{
        unstyled: true,
        duration: 5000,
        classNames: {
          toast:
            "flex w-(--width) items-center gap-3.5 rounded-2xl border bg-white dark:bg-zinc-800 py-3.5 pr-3 pl-4 text-zinc-900 dark:text-zinc-50 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.28)] max-sm:w-[calc(100%-2rem)]",
          success: "border-green-200 dark:border-green-800",
          info: "border-sky-200 dark:border-sky-800",
          warning: "border-amber-300 dark:border-amber-700",
          error: "border-red-300 dark:border-red-700",
          content: "min-w-0 flex-1",
          title: "text-base leading-snug font-semibold",
          description: "mt-0.5 text-sm text-zinc-600 dark:text-zinc-300",
          actionButton:
            "h-10 shrink-0 cursor-pointer rounded-lg bg-zinc-900 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white",
          closeButton:
            "order-last flex size-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-100 [&_svg]:size-4",
        },
      }}
      style={{ "--width": "26rem" } as React.CSSProperties}
      {...props}
    />
  )
}

export { Toaster }
