// Bảng slide của kiểu "Máy này" (26/12), thư mục và file của FreeShow (29/12). Dữ liệu đã kiểm bằng zod ở route.
import type { Response } from 'express'
import type { DeckPictureQuery, DeckQuery, DeckShowBody, FolderKind, FreeshowAudioAction, ProjectorApp } from '../../../shared/protocol'
import type { FreeshowFilesService } from '../services/freeshow/freeshowFiles'
import type { SlideDeckService } from '../services/slideDeck'
import type { SlideFoldersService } from '../services/slideFolders'
import { handle } from './handle'

export interface DeckControllerDeps {
  slideDeck: SlideDeckService
  folders: SlideFoldersService
  freeshowFiles: FreeshowFilesService
  openFile: (showId: string) => Promise<void>
  /** slideStyle.setToday */
  setLightToday: (on: boolean) => void
}

const kindOf = (res: Response) => (res.locals.params as { kind: FolderKind }).kind
const idOf = (res: Response) => (res.locals.params as { id: string }).id
/** Làm xong không có gì để trả. */
const done = (task: (res: Response) => Promise<void>) =>
  handle(async (_req, res) => {
    await task(res)
    res.status(204).end()
  })

export function createDeckController({ slideDeck, folders, freeshowFiles, openFile, setLightToday }: DeckControllerDeps) {
  return {
    /** GET /api/lyrics/deck?app=&show=&fresh= */
    load: handle(async (_req, res) => void res.json(await slideDeck.load(res.locals.query as DeckQuery))),
    /** GET /api/lyrics/deck/picture?show=&index= */
    picture: handle(async (_req, res) => {
      const { show, index } = res.locals.query as DeckPictureQuery
      res.json({ picture: await slideDeck.picture(show, index) })
    }),
    /** POST /api/lyrics/deck/show {app, showId, index} */
    show: handle(async (req, res) => {
      await slideDeck.show(req.body as DeckShowBody)
      res.status(204).end()
    }),
    /** POST /api/lyrics/deck/open {showId}: mở file trên máy chính, kể cả khi bấm từ điện thoại. */
    open: handle(async (req, res) => {
      await openFile((req.body as { showId: string }).showId)
      res.status(204).end()
    }),
    /** PUT /api/lyrics/deck/light-today {on} */
    lightToday: handle((req, res) => {
      setLightToday((req.body as { on: boolean }).on)
      res.status(204).end()
    }),
    /** POST /api/lyrics/deck/stop {app} */
    stop: handle(async (req, res) => {
      await slideDeck.stop((req.body as { app: ProjectorApp }).app)
      res.status(204).end()
    }),

    /** /api/lyrics/folders: đổi, mở thư mục chỉ cho máy chính (hộp chọn hiện trên máy đó). */
    listFolders: handle(async (_req, res) => void res.json({ folders: await folders.all() })),
    pickFolder: handle(async (_req, res) => void res.json(await folders.change(kindOf(res)))),
    openFolder: done((res) => folders.show(kindOf(res))),

    /** /api/lyrics/freeshow-…: ảnh / video nền, âm thanh trong thư mục của FreeShow. */
    listFiles: handle(async (_req, res) => void res.json(await freeshowFiles.list())),
    filePicture: handle(async (_req, res) => void res.json({ picture: await freeshowFiles.picture(idOf(res)) })),
    playMedia: done((res) => slideDeck.playMedia(idOf(res))),
    clearMedia: done(() => freeshowFiles.clearMedia()),
    playAudio: done((res) => freeshowFiles.playAudio(idOf(res))),
    controlAudio: handle(async (req, res) => {
      await freeshowFiles.control((req.body as { action: FreeshowAudioAction }).action)
      res.status(204).end()
    }),
  }
}

export type DeckController = ReturnType<typeof createDeckController>
