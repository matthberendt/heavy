// A photo of a workout plan, read by the Coach's AI, turned into routines (Plan › Routine from a
// photo). This file is the pure half: what the model is asked for, and how its answer becomes a
// bundle the plan import sheet (sheets.jsx PlanImport, lib/plan-share.js mergePlan) can add. The
// network half is plan-photo-ai.ts.
//
// The model only reads text off the picture. Which exercise a name means is decided here, by the
// same matcher the CSV and Hevy imports use, so a near miss becomes the user's own exercise rather
// than a guess at the wrong lift.
import { matchExercise, importId } from './import-csv.js'

export const PHOTO_PROMPT = [
  'This image shows a workout plan (a screenshot, a printout, a handwritten page or a whiteboard).',
  'Read every routine (training day) and every exercise in it.',
  'Answer with JSON only, in exactly this shape:',
  '{"routines":[{"name":"Day A","exercises":[{"name":"Bench Press","sets":3,"reps":8,"repsMin":6,"weight":60,"unit":"kg","seconds":0,"restSec":90,"note":""}]}]}',
  'Rules: "name" of an exercise is its common English gym name, equipment included when the plan shows it',
  '(for example "Dumbbell Bench Press"). "reps" is the top of a rep range and "repsMin" its bottom, or leave',
  'repsMin out for a single number. Timed holds use "seconds" instead of reps. Leave out weight, unit,',
  'restSec and note when the plan does not show them. If the plan has no day names, call them "Day 1",',
  '"Day 2" and so on. If the image is not a workout plan, answer {"routines":[]}.'
].join(' ')

const MAX_ROUTINES = 14
const MAX_EXERCISES = 30
const NOTE_MAX = 200

type Unit = 'kg' | 'lb'
type RawExercise = { name?: unknown, sets?: unknown, reps?: unknown, repsMin?: unknown, weight?: unknown, unit?: unknown, seconds?: unknown, restSec?: unknown, note?: unknown }
type RawRoutine = { name?: unknown, exercises?: unknown }

export type PhotoExercise = {
  id: string, sets: number, mode: 'reps' | 'time', weight: number,
  reps?: number, repsMin?: number, prog?: 'double', sec?: number, restSec?: number, note?: string
}
export type PhotoRoutine = { id: string, name: string, emoji: string, ex: PhotoExercise[] }
export type PhotoCustom = { id: string, n: string, custom: true, eq: 'custom', tg: '', desc: '', bp: null }
export type PhotoBundle = {
  name: string, from: string, fromPhoto: true,
  routines: PhotoRoutine[], customEx: PhotoCustom[], newNames: string[],
  week: Record<string, never>, exUnit: Record<string, never>, programmes: never[],
  dropped: 0, routineCount: number, exerciseCount: number, scheduledDays: 0,
  unit: Unit, sourceUnit: Unit, destinationUnit: Unit
}

/** The JSON in a model's answer: the whole text, or the first {...} in it (a model that wraps
 *  its answer in a code fence or a sentence). Null when there is none. */
export function photoAnswerJson(text: unknown): { routines?: unknown } | null {
  const s = String(text ?? '').trim()
  if (!s) return null
  const tries = [s, s.replace(/^```(?:json)?\s*|\s*```$/g, '')]
  const a = s.indexOf('{'), b = s.lastIndexOf('}')
  if (a >= 0 && b > a) tries.push(s.slice(a, b + 1))
  for (const x of tries) {
    try {
      const v = JSON.parse(x)
      if (v && typeof v === 'object' && !Array.isArray(v)) return v
    } catch { /* the next spelling */ }
  }
  return null
}

const str = (v: unknown, max = 80) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const int = (v: unknown, lo: number, hi: number) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) && n >= lo ? Math.min(n, hi) : 0
}

/** A weight read in `from`, in the profile's unit, to the nearest 0.5 (kg) or 1 (lb). */
export function photoWeight(value: unknown, from: unknown, to: Unit): number {
  const w = Number(value)
  if (!Number.isFinite(w) || w <= 0) return 0
  const src: Unit = /^(lb|lbs|pound)/i.test(String(from || '')) ? 'lb' : /^kg/i.test(String(from || '')) ? 'kg' : to
  const v = src === to ? w : src === 'kg' ? w * 2.20462 : w / 2.20462
  const step = to === 'kg' ? 0.5 : 1
  return Math.min(1000, Math.round(v / step) * step)
}

/** The model's answer as a bundle for the plan import sheet, or null when it holds no exercise.
 *  `unit` is the profile's; `customEx` the custom exercises already in state, so a name the user
 *  already made into an exercise is reused, not added twice. */
export function photoBundle(answer: unknown, { unit = 'kg', customEx = [] }: { unit?: Unit, customEx?: Array<{ id: string, n?: string }> } = {}): PhotoBundle | null {
  const raw = typeof answer === 'string' ? photoAnswerJson(answer) : answer as { routines?: unknown } | null
  const list = raw && Array.isArray(raw.routines) ? raw.routines as RawRoutine[] : []
  const own = new Map(customEx.filter(c => c && c.id && c.n).map(c => [String(c.n).toLowerCase(), c.id]))
  const customs = new Map<string, PhotoCustom>()
  const routines: PhotoRoutine[] = []
  list.slice(0, MAX_ROUTINES).forEach((r, ri) => {
    if (!r || typeof r !== 'object') return
    const ex: PhotoExercise[] = []
    for (const e of (Array.isArray(r.exercises) ? r.exercises as RawExercise[] : []).slice(0, MAX_EXERCISES)) {
      const name = str(e && e.name)
      if (!name) continue
      let id: string | null = matchExercise(name)
      if (!id) {
        const key = name.toLowerCase()
        id = own.get(key) || null
        if (!id) {
          const made = customs.get(key) || { id: importId('ph', 'photo|' + key), n: name, custom: true as const, eq: 'custom' as const, tg: '' as const, desc: '' as const, bp: null }
          customs.set(key, made)
          id = made.id
        }
      }
      const sets = int(e.sets, 1, 20) || 3
      const secs = int(e.seconds, 1, 3600)
      let reps = int(e.reps, 1, 100)
      const repsMin = int(e.repsMin, 1, 100)
      const weight = photoWeight(e.weight, e.unit, unit)
      let cfg: PhotoExercise
      if (secs && !reps) cfg = { id, sets, sec: secs, weight, mode: 'time' }
      else {
        if (!reps) reps = 10
        cfg = { id, sets, reps, weight, mode: 'reps' }
        if (repsMin && repsMin < reps) Object.assign(cfg, { repsMin, prog: 'double' })
      }
      const rest = int(e.restSec, 1, 3600)
      if (rest) cfg.restSec = rest
      const note = str(e.note, NOTE_MAX)
      if (note) cfg.note = note
      ex.push(cfg)
    }
    if (ex.length) routines.push({ id: 'photo' + ri, name: str(r.name, 60) || `Day ${routines.length + 1}`, emoji: 'figureStrength', ex })
  })
  if (!routines.length) return null
  const customList = [...customs.values()].filter(c => routines.some(r => r.ex.some(e => e.id === c.id)))
  return {
    name: '', from: '', fromPhoto: true,
    routines, customEx: customList, newNames: customList.map(c => c.n),
    week: {}, exUnit: {}, programmes: [],
    dropped: 0, routineCount: routines.length, exerciseCount: routines.reduce((n, r) => n + r.ex.length, 0), scheduledDays: 0,
    unit, sourceUnit: unit, destinationUnit: unit
  }
}
