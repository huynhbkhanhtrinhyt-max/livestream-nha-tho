import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FrontApp } from './projectors/localDevice'
import { createFreeshowDeck } from './freeshow/freeshowDeck'
import { createPowerpointDeck } from './powerpointDeck'
import { createSlideDeck, OPEN_WAIT_MS } from './slideDeck'

const line = (value: string) => ({ lines: [{ text: [{ value }] }] })
const SHOW = {
  name: 'Chúa đến',
  settings: { activeLayout: 'l2' },
  slides: {
    a: { group: 'Verse', globalGroup: 'verse', items: [line('Đêm nay')], children: ['a2'] },
    a2: { group: null, items: [line('Mừng đón cứu Chúa')] },
    b: { group: 'Chorus', globalGroup: 'chorus', items: [line('Giê-xu đã đến')] },
  },
  layouts: { l1: { slides: [{ id: 'b' }] }, l2: { slides: [{ id: 'a' }, { id: 'b' }, { id: 'a' }] } },
}
const SHOWS = {
  s1: { name: 'Thi ca', timestamps: { used: 5 } },
  s2: { name: 'Chúa đến', timestamps: { used: 9 } },
  s3: { name: 'Riêng', private: true, timestamps: { used: 99 } },
}

function setup({ front = null as FrontApp, blocked = false, output = null as unknown, opens = true } = {}) {
  const refused = vi.fn()
  const call = vi.fn(async (action: string): Promise<unknown> => {
    if (action === 'toggle_output_windows' && opens) front = 'freeshow'
    return ({ get_shows: SHOWS, get_output: output, get_show: SHOW } as Record<string, unknown>)[action] ?? null
  })
  const ask = vi.fn(async (request: { do: string }): Promise<unknown> =>
    request.do === 'deck' ? { id: 'C:\\a.pptx', total: 2, shows: [{ id: 'C:\\a.pptx', name: 'a' }] } : { picture: 'QUJD' },
  )
  const deck = createSlideDeck({ freeshow: createFreeshowDeck(call), powerpoint: createPowerpointDeck(ask), active: () => true, front: () => front, freeshowBlocked: () => blocked, freeshowRefused: refused })
  const sent = () => call.mock.calls.filter(([action]) => !action.startsWith('get_'))
  return { deck, call, ask, sent, refused }
}
const freeshow = { app: 'freeshow', show: '', fresh: '0' } as const
afterEach(() => vi.useRealTimers())

describe('bảng slide (Daniel chốt 26/12)', () => {
  it('FreeShow: đủ slide theo cách sắp đang dùng (cha rồi con), bài xếp theo tên, không hiện bài riêng tư', async () => {
    const deck = await setup().deck.load(freeshow)
    expect(deck).toMatchObject({ showId: 's2', title: 'Chúa đến', shows: [{ id: 's2', name: 'Chúa đến' }, { id: 's1', name: 'Thi ca' }] })
    expect(deck.slides).toEqual([
      { text: 'Đêm nay', group: 'verse' },
      { text: 'Mừng đón cứu Chúa', group: null },
      { text: 'Giê-xu đã đến', group: 'chorus' },
      { text: 'Đêm nay', group: 'verse' },
      { text: 'Mừng đón cứu Chúa', group: null },
    ])
  })

  it('FreeShow: mở bài đang chiếu trước; người vận hành chọn bài thì theo bài đó', async () => {
    const { deck, call } = setup({ output: { slide: { id: 's1' } } })
    expect((await deck.load(freeshow)).showId).toBe('s1')
    expect((await deck.load({ ...freeshow, show: 's2' })).showId).toBe('s2')
    expect(call.mock.calls.filter(([action]) => action === 'get_output')).toHaveLength(1)
  })

  it('FreeShow: bấm slide thì chiếu slide đó và mở cửa sổ chiếu nếu chưa mở; đang mở thì không mở lại', async () => {
    const closed = setup()
    await closed.deck.show({ app: 'freeshow', showId: 's2', index: 3 })
    expect(closed.sent()).toEqual([['index_select_slide', { showId: 's2', layoutId: 'l2', index: 3 }], ['toggle_output_windows', { value: true }]])
    const opened = setup({ front: 'freeshow' })
    await opened.deck.show({ app: 'freeshow', showId: 's2', index: 0 })
    expect(opened.sent()).toEqual([['start_show', { id: 's2' }]])
    await opened.deck.stop('freeshow')
    expect(opened.sent().at(-1)).toEqual(['toggle_output_windows', { value: false }])
  })

  it('FreeShow chưa được chỉnh cho máy 1 màn hình: chỉ cách bấm, không gọi lệnh làm nó hiện hộp báo lỗi', async () => {
    const { deck, sent } = setup({ blocked: true })
    await expect(deck.show({ app: 'freeshow', showId: 's2', index: 1 })).rejects.toThrow(/Chỉnh giúp FreeShow/)
    expect(sent()).toEqual([])
  })

  it('FreeShow: bảo chiếu mà không thấy cửa sổ nào mở ra thì báo và cho hiện nút chỉnh; mở được thì thôi (26/12)', async () => {
    vi.useFakeTimers()
    const stuck = setup({ opens: false })
    const failed = expect(stuck.deck.show({ app: 'freeshow', showId: 's2', index: 1 })).rejects.toThrow(/chưa mở được cửa sổ chiếu/)
    await vi.advanceTimersByTimeAsync(OPEN_WAIT_MS + 500)
    await failed
    expect(stuck.refused).toHaveBeenLastCalledWith(true)
    const fine = setup()
    await fine.deck.show({ app: 'freeshow', showId: 's2', index: 1 })
    expect(fine.refused).toHaveBeenLastCalledWith(false)
  })

  it('PowerPoint: số slide + file đang mở; ảnh chụp 1 lần rồi nhớ, bấm tải lại thì chụp lại', async () => {
    const { deck, ask } = setup()
    const powerpoint = { app: 'powerpoint', show: '', fresh: '0' } as const
    expect(await deck.load(powerpoint)).toMatchObject({ showId: 'C:\\a.pptx', title: 'a', slides: [{ text: '' }, { text: '' }] })
    const pictures = () => ask.mock.calls.filter(([request]) => request.do === 'picture').length
    expect(await deck.picture('C:\\a.pptx', 1)).toBe('data:image/jpeg;base64,QUJD')
    await deck.picture('C:\\a.pptx', 1)
    await deck.load(powerpoint)
    await deck.picture('C:\\a.pptx', 1)
    expect(pictures()).toBe(1)
    await deck.load({ ...powerpoint, fresh: '1' })
    await deck.picture('C:\\a.pptx', 1)
    expect(pictures()).toBe(2)
    await deck.show({ app: 'powerpoint', showId: 'C:\\a.pptx', index: 2 })
    expect(ask).toHaveBeenLastCalledWith({ do: 'show', id: 'C:\\a.pptx', index: 2 })
  })
})
