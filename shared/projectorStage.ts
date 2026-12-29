// Cửa sổ máy chiếu của phần mềm (trang /nen-may-chieu, Daniel chốt 29/12): ảnh / video đang chọn ở dưới, lời hoặc slide ở trên. protocol.ts xuất lại.
import { z } from 'zod'
import { overlayDisplaySchema } from './lyrics'
import { backdropViewSchema } from './media'

/** `picture` luôn gửi để trang nạp sẵn (video mất hơn 1 giây mới có hình đầu tiên); `pictureOn` = lúc này có hiện không. */
export const stageViewSchema = z.object({ picture: backdropViewSchema.nullable(), pictureOn: z.boolean(), display: overlayDisplaySchema.nullable() })
export type StageView = z.infer<typeof stageViewSchema>
export const EMPTY_STAGE: StageView = { picture: null, pictureOn: false, display: null }
