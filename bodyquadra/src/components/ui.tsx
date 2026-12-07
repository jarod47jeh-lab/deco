import { useEffect, useState, type ReactNode } from 'react'
import { animate, motion, useReducedMotion } from 'framer-motion'
import { create } from 'zustand'

const path = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
export const Icon = {
  home: path('M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10'),
  list: path('M4 6h16M4 12h16M4 18h10'),
  chart: path('M5 20V11M12 20V4M19 20v-6'),
  cam: path('M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z'),
  user: path('M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6'),
  play: <svg viewBox="0 0 24 24" aria-hidden="true" className="fill"><path d="M7 4.5v15l13-7.5z" /></svg>,
  pause: <svg viewBox="0 0 24 24" aria-hidden="true" className="fill"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>,
  prev: path('M6 5v14M19 5L9 12l10 7z'),
  next: path('M18 5v14M5 5l10 7L5 19z'),
  x: path('M6 6l12 12M18 6L6 18'),
  on: path('M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12'),
  off: path('M4 9v6h4l5 4V5L8 9zM17 9l4 6M21 9l-4 6'),
  plus: path('M12 5v14M5 12h14'),
  back: path('M15 5l-7 7 7 7'),
  flame: path('M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-5 0-8z'),
  check: path('M5 12l5 5L19 7'),
  food: path('M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 3c-2 1-3 4-3 7h3v11'),
  replay: path('M4 12a8 8 0 108-8M4 4v5h5'),
}

/** Compteur animé */
export function Count({ value }: { value: number }) {
  const reduce = useReducedMotion()
  const [v, setV] = useState(reduce ? value : 0)
  useEffect(() => {
    if (reduce) { setV(value); return }
    const c = animate(0, value, { duration: 0.6, ease: 'easeOut', onUpdate: (x) => setV(Math.round(x)) })
    return () => c.stop()
  }, [value, reduce])
  return <>{v}</>
}

// Boîte de confirmation (promesse)
const useAsk = create<{ ask: null | { msg: string; ok: string; res: (b: boolean) => void } }>(() => ({ ask: null }))
export const confirm = (msg: string, ok: string) => new Promise<boolean>((res) => useAsk.setState({ ask: { msg, ok, res } }))
export function ConfirmHost() {
  const a = useAsk((s) => s.ask)
  if (!a) return null
  const done = (b: boolean) => { useAsk.setState({ ask: null }); a.res(b) }
  return (
    <Sheet onClose={() => done(false)} label="Confirmation" role="alertdialog">
      <p>{a.msg}</p>
      <div className="row">
        <button className="btn ghost" onClick={() => done(false)}>Annuler</button>
        <button className="btn danger" onClick={() => done(true)}>{a.ok}</button>
      </div>
    </Sheet>
  )
}

export function Sheet({ children, onClose, label, role = 'dialog' }: { children: ReactNode; onClose: () => void; label: string; role?: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <motion.div className="modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <motion.div className="box" role={role} aria-modal="true" aria-label={label} initial={{ y: 80 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 38 }}>
        {children}
      </motion.div>
    </motion.div>
  )
}

export const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')
