// Pull to refresh, from the top of any screen: the page rubber-bands (iOS does that itself), a
// glass ring follows the finger and fills, and letting go past the mark spins it while the app
// reads what may have changed outside it: Apple Health, a server when one is paired, and the
// day (a screen left open overnight still shows yesterday until something renders it again).
import { useEffect, useRef, useState } from 'react'
import { pullDistance, pullProgress, PULL_TRIGGER } from '../lib/pull-refresh.ts'
import { useUI } from '../store/useUI.js'

const MIN_SPIN_MS = 700

// A drag that starts inside something that scrolls or swipes on its own is that thing's.
const OWN_GESTURE = '.sheet, .center, input, textarea, select, [contenteditable], .chips, .hm-wrap, .fv-strip, .pc-picks, .workout-swipe-stack, [data-no-pull]'

export default function PullToRefresh({ onRefresh, disabled = false }) {
  const [dist, setDist] = useState(0)
  const [busy, setBusy] = useState(false)
  const start = useRef(null)
  const live = useRef(0)
  const busyRef = useRef(false)

  useEffect(() => {
    if (disabled) return
    const down = e => {
      if (busyRef.current || e.touches.length !== 1 || window.scrollY > 0) { start.current = null; return }
      if (useUI.getState().sheets.length) { start.current = null; return }
      const el = e.target
      if (el && el.closest && el.closest(OWN_GESTURE)) { start.current = null; return }
      start.current = e.touches[0].clientY
    }
    const move = e => {
      if (start.current == null) return
      // Scrolled away from the top during the drag: it is a scroll after all.
      if (window.scrollY > 2) { start.current = null; live.current = 0; setDist(0); return }
      const d = pullDistance(e.touches[0].clientY - start.current)
      live.current = d
      setDist(d)
    }
    const up = () => {
      if (start.current == null) return
      start.current = null
      const d = live.current
      live.current = 0
      if (d < PULL_TRIGGER) { setDist(0); return }
      busyRef.current = true
      setBusy(true)
      setDist(PULL_TRIGGER)
      const t0 = Date.now()
      Promise.resolve().then(onRefresh).catch(() => {}).then(() => new Promise(r => setTimeout(r, Math.max(0, MIN_SPIN_MS - (Date.now() - t0))))).then(() => {
        busyRef.current = false
        setBusy(false)
        setDist(0)
      })
    }
    window.addEventListener('touchstart', down, { passive: true })
    window.addEventListener('touchmove', move, { passive: true })
    window.addEventListener('touchend', up, { passive: true })
    window.addEventListener('touchcancel', up, { passive: true })
    return () => {
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up)
      window.removeEventListener('touchcancel', up)
    }
  }, [disabled, onRefresh])

  const p = pullProgress(dist)
  const shown = dist > 2 || busy
  const C = 2 * Math.PI * 9
  return (
    <div className={'ptr' + (shown ? ' ptr-on' : '') + (busy ? ' ptr-busy' : '') + (p >= 1 ? ' ptr-ready' : '')} aria-hidden="true"
      style={{ transform: `translate(-50%, ${Math.round(dist - 44)}px) scale(${0.6 + 0.4 * p})`, opacity: shown ? Math.min(1, p * 1.4) : 0 }}>
      <svg viewBox="0 0 24 24" width="22" height="22">
        <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.4" className="ptr-track" />
        <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.4" strokeLinecap="round" className="ptr-fill"
          strokeDasharray={C} strokeDashoffset={busy ? C * 0.72 : C * (1 - p)} transform="rotate(-90 12 12)" />
      </svg>
    </div>
  )
}
