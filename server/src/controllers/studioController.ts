// Phòng phát: kéo âm lượng / tắt tiếng từng nguồn, đổi kiểu chuyển cảnh (đổi cảnh dùng POST /api/obs/scene có sẵn).
import type { AudioPatch, TransitionKind } from '../../../shared/protocol'
import type { StudioService } from '../services/studioService'
import { handle } from './handle'

export function createStudioController(studio: Pick<StudioService, 'setAudio' | 'setTransition'>) {
  return {
    /** PUT /api/studio/audio/:name {volumeDb?, muted?} */
    setAudio: handle(async (req, res) => void res.json(await studio.setAudio(String(req.params.name), req.body as AudioPatch))),
    /** PUT /api/studio/transition {kind} */
    setTransition: handle(async (req, res) => void res.json(await studio.setTransition((req.body as { kind: TransitionKind }).kind))),
  }
}

export type StudioController = ReturnType<typeof createStudioController>
