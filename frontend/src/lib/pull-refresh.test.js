import { describe, it, expect } from 'vitest'
import { pullDistance, pullProgress, PULL_TRIGGER, PULL_MAX } from './pull-refresh.ts'

describe('pullDistance', () => {
  it('is nothing for no pull or an upward one', () => {
    expect(pullDistance(0)).toBe(0)
    expect(pullDistance(-40)).toBe(0)
    expect(pullDistance(NaN)).toBe(0)
  })
  it('follows the finger less and less, and never past the maximum', () => {
    const a = pullDistance(50), b = pullDistance(100), c = pullDistance(2000)
    expect(a).toBeGreaterThan(0)
    expect(b - a).toBeLessThan(a)
    expect(c).toBeLessThan(PULL_MAX)
    expect(c).toBeGreaterThan(PULL_MAX * 0.85)
  })
  it('reaches the trigger with a deliberate pull, not a nudge', () => {
    expect(pullDistance(40)).toBeLessThan(PULL_TRIGGER)
    expect(pullDistance(200)).toBeGreaterThanOrEqual(PULL_TRIGGER)
  })
})

describe('pullProgress', () => {
  it('runs from 0 to 1 and stops at the trigger', () => {
    expect(pullProgress(0)).toBe(0)
    expect(pullProgress(PULL_TRIGGER / 2)).toBe(0.5)
    expect(pullProgress(PULL_TRIGGER * 3)).toBe(1)
    expect(pullProgress(-5)).toBe(0)
  })
})
