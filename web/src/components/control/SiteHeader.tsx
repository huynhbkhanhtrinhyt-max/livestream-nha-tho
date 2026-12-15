import { useState } from 'react'
import { LogOut, Menu, Power } from 'lucide-react'
import { BrandIcon } from '@/components/BrandIcon'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { APP_NAME } from '@/config'

interface Props {
  deviceName: string
  isMainPc: boolean
  streaming: boolean
  onLogout: () => void
  onShutdown: () => void
}

/** Thanh trên cùng: tên hệ thống, máy đang điều khiển, menu Thoát / Tắt hệ thống. */
export function SiteHeader({ deviceName, isMainPc, streaming, onLogout, onShutdown }: Props) {
  const [confirmShutdown, setConfirmShutdown] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 md:px-6">
        <BrandIcon className="size-6 text-amber-500" />
        <span className="text-lg font-bold tracking-tight uppercase">{APP_NAME}</span>
        <Badge variant="outline" className="ml-auto hidden h-8 px-3 sm:inline-flex">
          Đang điều khiển: {deviceName}
        </Badge>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="ml-auto size-10 sm:ml-0" aria-label="Menu">
              <Menu />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="sm:hidden">Đang điều khiển: {deviceName}</DropdownMenuLabel>
            <DropdownMenuItem className="h-10" onSelect={onLogout}>
              <LogOut /> Thoát (nhường máy khác)
            </DropdownMenuItem>
            {isMainPc && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="h-10 text-red-600 focus:text-red-600"
                  disabled={streaming}
                  onSelect={() => setConfirmShutdown(true)}
                >
                  <Power /> {streaming ? 'Tắt hệ thống (dừng phát trước)' : 'Tắt hệ thống live'}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <AlertDialog open={confirmShutdown} onOpenChange={setConfirmShutdown}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tắt hẳn hệ thống live?</AlertDialogTitle>
            <AlertDialogDescription>TV sẽ không xem được nữa cho tới khi bật lại bằng biểu tượng trên máy chính.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Không</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onShutdown}>
              Tắt hệ thống
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </header>
  )
}
