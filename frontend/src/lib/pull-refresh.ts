// Pull to refresh (components/PullToRefresh.tsx): how far the indicator follows a finger that
// drags down from the top of a screen. The page itself rubber-bands natively on iOS; this is the
// same feel for the indicator, so it slows as it goes and never runs off with the finger.

/** The distance a pull has to reach, in px, for letting go to refresh. */
export const PULL_TRIGGER = 72
/** The furthest the indicator travels, however far the finger goes. */
export const PULL_MAX = 140

/** Rubber band: `dy` px of finger travel as px of indicator travel, 0 for none or upward. */
export function pullDistance(dy: number, max = PULL_MAX): number {
  if (!Number.isFinite(dy) || dy <= 0) return 0
  return max * (1 - 1 / (dy * 0.8 / max + 1))
}

/** 0 to 1 toward the trigger point: what the indicator draws of its ring. */
export function pullProgress(distance: number): number {
  if (!Number.isFinite(distance) || distance <= 0) return 0
  return Math.min(1, distance / PULL_TRIGGER)
}
