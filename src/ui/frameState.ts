/** Shared frame status helpers for the Frames list and the frame inspector. */

export type FrameState = 'pending' | 'valid' | 'invalid'

export function frameState(valid: boolean, checked: boolean): FrameState {
  if (!checked) return 'pending'
  return valid ? 'valid' : 'invalid'
}

export function frameStateLabel(state: FrameState): string {
  if (state === 'pending') return 'Not checked'
  return state === 'valid' ? 'Valid' : 'Invalid'
}
