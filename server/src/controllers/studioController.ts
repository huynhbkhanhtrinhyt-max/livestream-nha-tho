// Bàn âm thanh (kéo âm lượng / tắt tiếng từng nguồn), thêm / xoá điện thoại làm camera.
import type { AudioPatch, CameraQuality } from '../../../shared/protocol'
import type { LiveCameras } from '../liveCameras'
import type { StudioService } from '../services/studioService'
import { handle } from './handle'

export interface StudioControllerDeps {
  studio: Pick<StudioService, 'setAudio'>
  cameras: Pick<LiveCameras, 'add' | 'remove' | 'limit'>
}

export function createStudioController({ studio, cameras }: StudioControllerDeps) {
  return {
    /** PUT /api/studio/audio/:name {volumeDb?, muted?} */
    setAudio: handle(async (req, res) => void res.json(await studio.setAudio(String(req.params.name), req.body as AudioPatch))),
    /** POST /api/cameras: thêm điện thoại làm camera. */
    addCamera: handle(async (_req, res) => void res.status(201).json({ camera: await cameras.add() })),
    /** DELETE /api/cameras/:id */
    removeCamera: handle(async (req, res) => {
      await cameras.remove(String(req.params.id))
      res.status(204).end()
    }),
    /** PUT /api/cameras/:id/quality {max: '720'|'1080'|'1440'|'2160'|null} */
    limitCamera: handle(async (req, res) => {
      const { max } = req.body as { max: CameraQuality | null }
      res.json({ camera: cameras.limit(String(req.params.id), max) })
    }),
  }
}

export type StudioController = ReturnType<typeof createStudioController>
