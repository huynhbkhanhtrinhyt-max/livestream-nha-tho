import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import type { SlideDeck } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { findShows } from './deckText'

/** Ít bài thì nhìn là thấy, khỏi hiện ô tìm. */
const SEARCH_FROM = 8

/** Chọn bài khác để xem slide (chưa chiếu): mọi bài trong FreeShow, hoặc các file PowerPoint đang mở. Gõ không dấu cũng tìm được. */
export function ShowPicker({ deck, onPick }: { deck: SlideDeck; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const found = findShows(deck.shows, search)

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setSearch('')
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-11 min-w-0 flex-1 basis-44 justify-between text-base font-semibold" aria-label={`Bài đang xem: ${deck.title}. Bấm để chọn bài khác`}>
          <span className="truncate">{deck.title || 'Chọn bài'}</span> <ChevronDown className="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-72 space-y-2 p-2">
        {deck.shows.length >= SEARCH_FROM && <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm bài (gõ không dấu cũng được)" className="h-11 text-base" aria-label="Tìm bài" />}
        <div className="max-h-72 overflow-y-auto">
          {found.map((show) => (
            <button
              key={show.id}
              type="button"
              className="flex min-h-11 w-full items-center gap-2 rounded-sm px-2 text-left text-sm font-medium hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
              onClick={() => {
                setOpen(false)
                onPick(show.id)
              }}
            >
              <Check className={cn('size-4 shrink-0', show.id !== deck.showId && 'invisible')} /> <span className="min-w-0 wrap-anywhere">{show.name}</span>
            </button>
          ))}
          {found.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">Không thấy bài nào.</p>}
        </div>
      </PopoverContent>
    </Popover>
  )
}
