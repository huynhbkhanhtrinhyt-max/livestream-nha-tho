import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FrontApp } from './projectors/localDevice'
import { createFreeshowDeck } from './freeshow/freeshowDeck'
import type { OwnShow } from './freeshow/showFiles'
import type { PowerpointDeck } from './powerpointDeck'
import { COVER_MS, createSlideDeck, DRAW_MS, OPEN_WAIT_MS } from './slideDeck'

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

function setup({ raises = false, front = null as FrontApp, blocked = false, output = null as unknown, opens = true, freeshowOpen = true } = {}) {
  let owning = false
  const own = { app: vi.fn((): 'powerpoint' | 'freeshow' => 'freeshow'), play: vi.fn(() => void (owning = true)), active: vi.fn(() => owning), load: vi.fn(async () => ({ app: 'freeshow' as const, showId: 'tự', title: '', shows: [], slides: [] })), show: vi.fn(async () => void (owning = true)), stop: vi.fn(() => void (owning = false)) }
  const asPictures = vi.fn(async (): Promise<OwnShow | null> => null)
  const refused = vi.fn()
  const aside = vi.fn(async () => {})
  const raise = vi.fn(async () => {
    if (raises) front = 'freeshow'
    return raises
  })
  const behindCover = vi.fn((task: () => Promise<void>) => task())
  const call = vi.fn(async (action: string, _data?: Record<string, unknown>): Promise<unknown> => {
    if (action === 'toggle_output_windows' && opens) front = 'freeshow'
    return ({ get_shows: SHOWS, get_output: output, get_show: SHOW } as Record<string, unknown>)[action] ?? null
  })
  const freeshowFiles = { playMedia: vi.fn(async (id: string) => void (await call('play_media', { path: id }))) }
  const powerpoint = { load: vi.fn(), picture: vi.fn(), show: vi.fn(async () => {}), stop: vi.fn(async () => {}), quit: vi.fn(() => new Promise<void>(() => {})), warm: vi.fn(), prepare: vi.fn() } as unknown as PowerpointDeck
  const deck = createSlideDeck({ freeshow: createFreeshowDeck(call), powerpoint, freeshowFiles, own, asPictures, freeshowOpen: () => freeshowOpen, active: () => true, front: () => front, freeshowBlocked: () => blocked, moveFreeshowAside: aside, behindCover, raiseFreeshow: raise, freeshowRefused: refused })
  const sent = () => call.mock.calls.filter(([action]) => !action.startsWith('get_'))
  return { asPictures, setFront: (next: FrontApp) => void (front = next), deck, call, powerpoint, own, sent, refused, aside, behindCover }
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

  it('FreeShow: bấm ảnh / video nền thì phát rồi mở cửa sổ chiếu nếu chưa mở (29/12)', async () => {
    const closed = setup()
    await closed.deck.playMedia('C:\\nen.mp4')
    expect(closed.sent()).toEqual([['play_media', { path: 'C:\\nen.mp4' }], ['toggle_output_windows', { value: true }]])
    expect(closed.aside).toHaveBeenCalledOnce()
    const opened = setup({ front: 'freeshow' })
    await opened.deck.playMedia('C:\\nen.mp4')
    expect(opened.sent()).toEqual([['play_media', { path: 'C:\\nen.mp4' }]])
    expect(opened.aside).not.toHaveBeenCalled()
  })

  it('PowerPoint: chiếu / dừng giao cho powerpointDeck; tắt hệ thống mà PowerPoint treo thì không chờ mãi', async () => {
    vi.useFakeTimers()
    const { deck, powerpoint } = setup()
    await deck.show({ app: 'powerpoint', showId: 'C:\\a.pptx', index: 2 })
    expect(powerpoint.show).toHaveBeenCalledWith('C:\\a.pptx', 2, false)
    const quitting = deck.quit()
    await vi.advanceTimersByTimeAsync(4_000)
    await expect(quitting).resolves.toBeUndefined()
  })

  it('FreeShow đang tắt: phần mềm tự chiếu, không gọi FreeShow; đè lên slide PowerPoint xong mới dừng PowerPoint (29/12)', async () => {
    vi.useFakeTimers()
    const { deck, own, powerpoint, sent } = setup({ freeshowOpen: false, front: 'powerpoint' })
    expect((await deck.load(freeshow)).showId).toBe('tự')
    await deck.show({ app: 'freeshow', showId: 's2', index: 3 })
    expect(own.show).toHaveBeenCalledWith('s2', 3)
    expect(powerpoint.stop).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(COVER_MS)
    expect(powerpoint.stop).toHaveBeenCalledOnce()
    await deck.stop('freeshow')
    expect(own.stop).toHaveBeenCalledOnce()
    expect(sent()).toEqual([])
  })

  it('đang chiếu PowerPoint mà FreeShow đang mở: che máy chiếu tới khi FreeShow vẽ xong; máy chiếu trống thì không che (31/12)', async () => {
    vi.useFakeTimers()
    const { deck, behindCover, sent } = setup({ front: 'powerpoint' })
    let done = false
    const showing = deck.show({ app: 'freeshow', showId: 's2', index: 1 }).then(() => void (done = true))
    await vi.advanceTimersByTimeAsync(DRAW_MS - 50)
    expect(sent().map(([action]) => action)).toEqual(['index_select_slide'])
    await vi.advanceTimersByTimeAsync(100)
    expect(sent().at(-1)).toEqual(['toggle_output_windows', { value: true }])
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(DRAW_MS)
    await showing
    expect(behindCover).toHaveBeenCalledOnce()
    // Cửa sổ của nó còn mở ở dưới: tự đưa lên, không bảo nó mở lại (nó nhảy lên trên tấm che, loé bài cũ).
    const under = setup({ front: 'powerpoint', raises: true })
    const raising = under.deck.show({ app: 'freeshow', showId: 's2', index: 1 })
    await vi.advanceTimersByTimeAsync(DRAW_MS)
    await raising
    expect(under.sent().map(([action]) => action)).toEqual(['index_select_slide'])
    const empty = setup()
    await empty.deck.show({ app: 'freeshow', showId: 's2', index: 1 })
    expect(empty.behindCover).not.toHaveBeenCalled()
  })

  it('vừa đè lên PowerPoint đã bấm Dừng: dừng luôn PowerPoint, slide cũ không hiện ra lại (31/12)', async () => {
    vi.useFakeTimers()
    const { deck, own, powerpoint } = setup({ freeshowOpen: false, front: 'powerpoint' })
    await deck.show({ app: 'freeshow', showId: 's2', index: 1 })
    await deck.stop('freeshow')
    expect(powerpoint.stop).toHaveBeenCalledOnce()
    expect(own.stop).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(COVER_MS)
    expect(powerpoint.stop).toHaveBeenCalledOnce()
  })

  it('đang tự chiếu mà bấm bài PowerPoint: PowerPoint mở xong ở dưới rồi mới thôi tự chiếu', async () => {
    const { deck, own, powerpoint } = setup({ freeshowOpen: false })
    await deck.show({ app: 'freeshow', showId: 's2', index: 1 })
    own.stop.mockClear()
    vi.mocked(powerpoint.show).mockImplementation(async () => expect(own.stop).not.toHaveBeenCalled())
    await deck.show({ app: 'powerpoint', showId: 'C:\\a.pptx', index: 1 })
    expect(own.stop).toHaveBeenCalledOnce()
  })
})

describe('PowerPoint kiểu "Nhẹ máy": chiếu bằng ảnh (Daniel chốt 1/1/2027)', () => {
  const show: OwnShow = { id: 'C:\\a.pptx', name: 'a', slides: [], app: 'powerpoint' }
  const body = { app: 'powerpoint' as const, showId: show.id, index: 2 }

  it('phần mềm tự chiếu, không gọi PowerPoint; đang có FreeShow / PowerPoint thật phía sau thì phủ kín rồi mới dừng nó', async () => {
    vi.useFakeTimers()
    const s = setup({ front: 'powerpoint' })
    s.asPictures.mockResolvedValue(show)
    await s.deck.show(body)
    expect(s.own.play).toHaveBeenCalledWith(show, 2)
    expect(s.powerpoint.show).not.toHaveBeenCalled()
    expect(s.powerpoint.stop).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(COVER_MS + 50)
    expect(s.powerpoint.stop).toHaveBeenCalledOnce()
    const other = setup({ front: 'freeshow' })
    other.asPictures.mockResolvedValue(show)
    await other.deck.show(body)
    await vi.advanceTimersByTimeAsync(COVER_MS + 50)
    expect(other.sent().at(-1)).toEqual(['toggle_output_windows', { value: false }])
  })

  it('Dừng chiếu chỉ dừng đúng phần mềm đang chiếu', async () => {
    const s = setup()
    s.asPictures.mockResolvedValue(show)
    s.own.app.mockReturnValue('powerpoint')
    await s.deck.show(body)
    await s.deck.stop('powerpoint')
    expect(s.own.stop).toHaveBeenCalledOnce()
    expect(s.powerpoint.stop).not.toHaveBeenCalled()
  })

  it('game chưa đồng ý chiếu bằng ảnh: báo câu nhắc, không chiếu gì', async () => {
    const s = setup()
    s.asPictures.mockRejectedValue(new Error('Đây là game'))
    await expect(s.deck.show(body)).rejects.toThrow(/game/)
    expect(s.own.play).not.toHaveBeenCalled()
    expect(s.asPictures).toHaveBeenCalledWith(show.id, false)
  })
})
