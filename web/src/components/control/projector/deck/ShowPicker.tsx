import { useState } from 'react'
import { Check, ChevronDown, LoaderCircle } from 'lucide-react'
import type { DeckPrepState, SlideDeck } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { KIND_BADGE } from '../slideStyleText'
import { findShows, isPending } from './deckText'

/** Ít bài thì nhìn là thấy, khỏi hiện ô tìm. */
const SEARCH_FROM = 8

/** Chọn bài khác để xem slide (chưa chiếu): mọi bài trong FreeShow, hoặc các file PowerPoint đang mở. Gõ không dấu cũng tìm được. Bài chưa mở sẵn xong có vòng xoay. */
export function ShowPicker({ deck, prep, onPick }: { deck: SlideDeck; prep: DeckPrepState | null; onPick: (id: string) => void }) {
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
        <Button variant="outline" className="h-10 desk:h-8 min-w-0 flex-1 basis-36 justify-between text-base desk:text-sm font-semibold" aria-label={`Bài đang xem: ${deck.title}. Bấm để chọn bài khác`}>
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
              <Check className={cn('size-4 shrink-0', show.id !== deck.showId && 'invisible')} /> <span className="min-w-0 flex-1 wrap-anywhere">{show.name}</span>
              {show.kind && <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{KIND_BADGE[show.kind]}</span>}
              {isPending(prep, show.id) && <LoaderCircle className="size-4 shrink-0 animate-spin text-amber-500" aria-label="Đang chuẩn bị" />}
            </button>
          ))}
          {found.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">Không thấy bài nào.</p>}
        </div>
      </PopoverContent>
    </Popover>
  )
}
