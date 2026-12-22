// Bản nháp của hộp "Sửa màn chờ": chỉ khi bấm LƯU mới gửi lên máy chính, TV mới đổi.
import { DEFAULT_STANDBY_LOOK, STANDBY_VIDEO_MAX_BYTES, type StandbyLook, type StandbyState } from '@shared/protocol'
import type { StandbyContent } from '@/components/viewer/StandbyScreen'

/** Ảnh/video: giữ như đang có · về mặc định · file mới chọn (`url` = blob: để xem thử). */
export type FileDraft = { kind: 'keep' } | { kind: 'default' } | { kind: 'file'; file: File; url: string; isVideo: boolean }

export interface StandbyDraft {
  look: StandbyLook
  background: FileDraft
  logo: FileDraft
}

export const draftOf = (state: StandbyState): StandbyDraft => ({ look: state.look, background: { kind: 'keep' }, logo: { kind: 'keep' } })
/** Nút "Về mặc định". */
export const DEFAULT_DRAFT: StandbyDraft = { look: DEFAULT_STANDBY_LOOK, background: { kind: 'default' }, logo: { kind: 'default' } }

export type BackgroundKind = 'default' | 'image' | 'video'

export function backgroundKind(state: StandbyState, draft: FileDraft): BackgroundKind {
  if (draft.kind === 'default') return 'default'
  if (draft.kind === 'file') return draft.isVideo ? 'video' : 'image'
  if (state.video) return 'video'
  return state.image ? 'image' : 'default'
}

/** Nội dung khung xem thử: kiểu đang sửa + file mới chọn (chưa gửi). */
export function draftContent(state: StandbyState, { look, background, logo }: StandbyDraft): StandbyContent {
  const media =
    background.kind === 'keep'
      ? { image: state.image, video: state.video }
      : background.kind === 'default'
        ? { image: null, video: null }
        : { image: background.isVideo ? null : background.url, video: background.isVideo ? background.url : null }
  return { look, ...media, logo: logo.kind === 'keep' ? state.logo : logo.kind === 'file' ? logo.url : null }
}

const VIDEO_NAME = /\.(mp4|mov|m4v|mkv|webm|avi|wmv|mts|3gp)$/i
/** Windows không nhận ra loại vài file (vd .mkv) nên xem thêm đuôi file. */
export const isVideoFile = (file: { type: string; name: string }) => file.type.startsWith('video/') || (!file.type && VIDEO_NAME.test(file.name))

/** Vì sao chưa gửi được video này; null = gửi được. */
export function videoProblem(file: { size: number }, streaming: boolean): string | null {
  if (streaming) return 'Đang phát sóng nên chưa đổi video được (máy nặng, hình live dễ giật). Dừng phát rồi đổi.'
  if (file.size > STANDBY_VIDEO_MAX_BYTES) return `Video quá lớn (tối đa ${STANDBY_VIDEO_MAX_BYTES / 1024 / 1024} MB). Chọn video ngắn hơn.`
  return null
}
