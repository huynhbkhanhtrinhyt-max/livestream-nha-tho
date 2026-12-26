// Bảng slide PowerPoint (Daniel chốt 26/12): file đang mở, ảnh nhỏ từng slide, bấm slide nào chiếu slide đó. Việc với PowerPoint do
// scripts/lib/bang-slide.ps1 làm. Ảnh giữ lại ở đây: đang chiếu slide có hiệu ứng lặp mãi thì chụp 1 ảnh mất tới 5 giây (thường 50 ms).
import { z } from 'zod'
import type { SlideDeck } from '../../../shared/protocol'
import type { AskPowerpoint } from './readerAsks'

const MAX_PICTURES = 400
const deckSchema = z.object({ id: z.string().nullable(), total: z.number().int().min(0), shows: z.array(z.object({ id: z.string(), name: z.string() })) })
const pictureSchema = z.object({ picture: z.string().min(1) })

export function createPowerpointDeck(ask: AskPowerpoint) {
  const pictures = new Map<string, Promise<string>>()

  async function takePicture(show: string, index: number): Promise<string> {
    const { picture } = pictureSchema.parse(await ask({ do: 'picture', id: show, index }))
    return `data:image/jpeg;base64,${picture}`
  }

  return {
    async load(wanted: string, fresh: boolean): Promise<SlideDeck> {
      if (fresh) pictures.clear()
      let deck = deckSchema.parse(await ask({ do: 'deck', id: wanted, index: 0 }))
      if (wanted && !deck.id) deck = deckSchema.parse(await ask({ do: 'deck', id: '', index: 0 })) // file vừa bị đóng
      const title = deck.shows.find((show) => show.id === deck.id)?.name ?? ''
      return { app: 'powerpoint', showId: deck.id, title, shows: deck.shows, slides: Array.from({ length: deck.total }, () => ({ text: '', group: null })) }
    },
    picture(show: string, index: number): Promise<string> {
      const key = `${index}|${show}`
      const known = pictures.get(key)
      if (known) return known
      if (pictures.size >= MAX_PICTURES) pictures.clear()
      const taken = takePicture(show, index)
      pictures.set(key, taken)
      taken.catch(() => pictures.delete(key)) // chụp hỏng thì lần sau chụp lại
      return taken
    },
    async show(showId: string, index: number): Promise<void> {
      await ask({ do: 'show', id: showId, index })
    },
    async stop(): Promise<void> {
      await ask({ do: 'stop', id: '', index: 0 })
    },
  }
}

export type PowerpointDeck = ReturnType<typeof createPowerpointDeck>
