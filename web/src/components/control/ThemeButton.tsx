import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { savedTheme, saveTheme } from '@/lib/theme'

/** Nút mặt trăng / mặt trời cạnh menu ☰ (Daniel chốt 25/12): bấm 1 lần là đổi, chỉ máy này. */
export function ThemeButton() {
  const [theme, setTheme] = useState(savedTheme)
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = next === 'dark' ? 'Giao diện tối' : 'Giao diện sáng'
  return (
    <Button
      variant="outline"
      size="icon"
      className="ml-auto size-10 sm:ml-0"
      aria-label={label}
      title={label}
      onClick={() => {
        saveTheme(next)
        setTheme(next)
      }}
    >
      {next === 'dark' ? <Moon /> : <Sun />}
    </Button>
  )
}
