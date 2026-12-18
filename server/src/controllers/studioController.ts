// Phòng phát: kéo âm lượng / tắt tiếng từng nguồn, đổi kiểu chuyển cảnh (đổi cảnh dùng POST /api/obs/scene có sẵn),
// thêm / xoá điện thoại làm camera.
import type { AudioPatch, TransitionKind } from '../../../shared/protocol'
import type { LiveCameras } from '../liveCameras'
import type { StudioService } from '../services/studioService'
import { handle } from './handle'

export interface StudioControllerDeps {
  studio: Pick<StudioService, 'setAudio' | 'setTransition'>
  cameras: Pick<LiveCameras, 'add' | 'remove'>
}

export function createStudioController({ studio, cameras }: StudioControllerDeps) {
  return {
    /** PUT /api/studio/audio/:name {volumeDb?, muted?} */
    setAudio: handle(async (req, res) => void res.json(await studio.setAudio(String(req.params.name), req.body as AudioPatch))),
    /** PUT /api/studio/transition {kind} */
    setTransition: handle(async (req, res) => void res.json(await studio.setTransition((req.body as { kind: TransitionKind }).kind))),
    /** POST /api/cameras: thêm điện thoại làm camera. */
    addCamera: handle(async (_req, res) => void res.status(201).json({ camera: await cameras.add() })),
    /** DELETE /api/cameras/:id */
    removeCamera: handle(async (req, res) => {
      await cameras.remove(String(req.params.id))
      res.status(204).end()
    }),
  }
}

export type StudioController = ReturnType<typeof createStudioController>
