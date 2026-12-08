import { describe, it, expect } from 'vitest'
import { photoAnswerJson, photoBundle, photoWeight } from './plan-photo.ts'
import { EXIDX } from './exercises.js'

describe('photoAnswerJson', () => {
  it('reads plain JSON, a fenced block and JSON inside a sentence', () => {
    expect(photoAnswerJson('{"routines":[]}')).toEqual({ routines: [] })
    expect(photoAnswerJson('```json\n{"routines":[1]}\n```')).toEqual({ routines: [1] })
    expect(photoAnswerJson('Here it is: {"routines":[2]} done')).toEqual({ routines: [2] })
  })
  it('is null for no JSON object', () => {
    expect(photoAnswerJson('')).toBe(null)
    expect(photoAnswerJson('no plan here')).toBe(null)
    expect(photoAnswerJson('[1,2]')).toBe(null)
  })
})

describe('photoWeight', () => {
  it('converts to the profile unit and rounds to its step', () => {
    expect(photoWeight(60, 'kg', 'kg')).toBe(60)
    expect(photoWeight(135, 'lbs', 'kg')).toBe(61)
    expect(photoWeight(60, 'kg', 'lb')).toBe(132)
    expect(photoWeight(62.3, '', 'kg')).toBe(62.5)
    expect(photoWeight(-5, 'kg', 'kg')).toBe(0)
    expect(photoWeight('x', 'kg', 'kg')).toBe(0)
  })
})

describe('photoBundle', () => {
  const answer = JSON.stringify({
    routines: [
      { name: 'Push', exercises: [
        { name: 'Barbell Bench Press', sets: 4, reps: 8, repsMin: 6, weight: 60, unit: 'kg', restSec: 120 },
        { name: 'Zorblax Flyer Thing', sets: 3, reps: 12 },
        { name: 'Plank', sets: 3, seconds: 45 }
      ] },
      { name: '', exercises: [{ name: 'Barbell Squat', sets: 5, reps: 5 }] },
      { name: 'Empty', exercises: [] }
    ]
  })

  it('builds routines for the plan import sheet', () => {
    const b = photoBundle(answer, { unit: 'kg' })
    expect(b.routineCount).toBe(2)
    expect(b.exerciseCount).toBe(4)
    expect(b.routines.map(r => r.name)).toEqual(['Push', 'Day 2'])
    const [bench, odd, plank] = b.routines[0].ex
    expect(EXIDX[bench.id]).toBeTruthy()
    expect(bench).toMatchObject({ sets: 4, reps: 8, repsMin: 6, prog: 'double', weight: 60, mode: 'reps', restSec: 120 })
    expect(plank).toMatchObject({ mode: 'time', sec: 45, sets: 3 })
    expect(EXIDX[odd.id]).toBeFalsy()
    expect(b.customEx).toEqual([expect.objectContaining({ id: odd.id, n: 'Zorblax Flyer Thing', custom: true })])
    expect(b.newNames).toEqual(['Zorblax Flyer Thing'])
    expect(b.unit).toBe('kg')
  })

  it('reuses a custom exercise the user already has by name', () => {
    const b = photoBundle(answer, { customEx: [{ id: 'mine1', n: 'zorblax flyer thing' }] })
    expect(b.routines[0].ex[1].id).toBe('mine1')
    expect(b.customEx).toEqual([])
  })

  it('fills sensible defaults and clamps what the model got wrong', () => {
    const b = photoBundle({ routines: [{ name: 'A', exercises: [{ name: 'Barbell Squat', sets: 99, reps: 'lots' }] }] })
    expect(b.routines[0].ex[0]).toMatchObject({ sets: 20, reps: 10, weight: 0 })
  })

  it('is null when the photo held no exercise', () => {
    expect(photoBundle('{"routines":[]}')).toBe(null)
    expect(photoBundle('not json')).toBe(null)
    expect(photoBundle({ routines: [{ name: 'X', exercises: [{ name: '' }] }] })).toBe(null)
  })
})
