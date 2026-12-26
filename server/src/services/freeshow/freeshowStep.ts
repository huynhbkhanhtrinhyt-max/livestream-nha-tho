// Chuyển slide FreeShow trên máy chính bằng phím ← → (Daniel chốt 25/12, đổi từ nút sang phím 26/12), qua API của FreeShow (freeshowApi.ts).
import type { SlideStep } from '../../../../shared/protocol'
import type { FreeshowCall } from './freeshowApi'

const ACTION: Record<SlideStep, string> = { next: 'next_slide', previous: 'previous_slide' }

export const createFreeshowStep =
  (call: FreeshowCall) =>
  async (step: SlideStep): Promise<void> =>
    void (await call(ACTION[step]))
