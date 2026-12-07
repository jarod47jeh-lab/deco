import { useEffect, useReducer, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { PHASE_LABEL, SESSIONS, type Feel, type Phase, type SessionId } from '../data/exercises'
import { buildList, buildSteps, clamp, levelOf, minutes, recordSession } from '../lib/program'
import { getMe, update, useMe } from '../lib/store'
import { beep, initAudio, keepAwake, releaseAwake } from '../lib/sound'
import { Posture } from './Posture'
import { Icon, confirm } from './ui'

const C = 2 * Math.PI * 88
const PHASE_VAR: Record<Phase, string> = { ready: '--warm', warm: '--warm', work: '--work', rest: '--rest', cool: '--rest' }

export function Player({ sid, onClose }: { sid: SessionId; onClose: () => void }) {
  const me = useMe()
  const [{ lv, steps, cum, total, list }] = useState(() => {
    const p = getMe()
    const lv = levelOf(p)
    const steps = buildSteps(sid, p, lv)
    const cum: number[] = []
    let a = 0
    steps.forEach((s) => { cum.push(a); a += s.d })
    return { lv, steps, cum, total: a, list: buildList(sid, p) }
  })
  const [idx, setIdx] = useState(0)
  const [stage, setStage] = useState<'run' | 'done' | 'saved'>('run')
  const [msg, setMsg] = useState('')
  const [, tick] = useReducer((x: number) => x + 1, 0)
  const st = useRef({ endAt: Date.now() + steps[0].d * 1000, stepStart: Date.now(), paused: false, pauseRem: 0, active: 0, last: Date.now(), lastSec: null as number | null, i: 0 })
  const timer = useRef<number>(0)

  const go = (i: number) => {
    const now = Date.now(), s = steps[i], r = st.current
    r.i = i; r.stepStart = now; r.endAt = now + s.d * 1000; r.paused = false; r.lastSec = null
    setIdx(i); tick()
    if (s.k === 'work') beep(880, 300)
    else if (s.k === 'rest' || s.k === 'cool') beep(520, 220)
  }
  const finish = () => { clearInterval(timer.current); releaseAwake(); beep(880, 500); setStage('done') }
  const next = () => (st.current.i + 1 >= steps.length ? finish() : go(st.current.i + 1))
  const nextRef = useRef(next)
  nextRef.current = next

  useEffect(() => {
    initAudio(); keepAwake()
    timer.current = window.setInterval(() => {
      const r = st.current, now = Date.now()
      if (!r.paused) r.active += now - r.last
      r.last = now
      if (r.paused) return
      const rem = r.endAt - now
      const sec = Math.ceil(rem / 1000)
      if (sec !== r.lastSec) { r.lastSec = sec; if (sec > 0 && sec <= 3) beep(660, 120) }
      if (rem <= 0) nextRef.current(); else tick()
    }, 100)
    const vis = () => { if (document.visibilityState === 'visible') keepAwake() }
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(timer.current); releaseAwake(); document.removeEventListener('visibilitychange', vis) }
  }, [])

  const pause = (p: boolean) => {
    const r = st.current
    if (r.paused === p) return
    if (p) { r.pauseRem = Math.max(0, r.endAt - Date.now()); r.paused = true }
    else { r.endAt = Date.now() + r.pauseRem; r.paused = false; r.last = Date.now() }
    tick()
  }

  // Raccourcis clavier (ordinateur)
  useEffect(() => {
    if (stage !== 'run') return
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); pause(!st.current.paused) }
      if (e.code === 'ArrowRight') next()
      if (e.code === 'ArrowLeft') go(Math.max(0, st.current.i - 1))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const save = (f: Feel | '') => {
    const { patch, msg } = recordSession(getMe(), sid, lv, st.current.active / 1000, f, list)
    update(patch)
    setMsg(msg); setStage('saved'); toast.success(msg)
  }

  if (stage !== 'run') {
    return (
      <div className="player" style={{ ['--phase' as string]: 'var(--rest)' }}>
        <div className="p-body center">
          {stage === 'done' ? (
            <>
              <div className="p-kind">Séance terminée</div>
              <h2 className="p-name">{SESSIONS[sid].n}</h2>
              <p className="muted">{minutes(st.current.active / 1000)} min d'effort au niveau {lv}. Comment c'était ?</p>
              <div className="feels">
                <button className="btn" onClick={() => save('facile')}>Trop facile</button>
                <button className="btn" onClick={() => save('bien')}>Juste bien</button>
                <button className="btn" onClick={() => save('dur')}>Très dur</button>
                <button className="btn ghost" onClick={() => save('')}>Passer</button>
              </div>
            </>
          ) : (
            <>
              <div className="p-kind">Bien joué</div>
              <h2 className="p-name">{msg}</h2>
              <div className="feels"><button className="btn" onClick={onClose}>Retour à l'accueil</button></div>
            </>
          )}
        </div>
      </div>
    )
  }

  const s = steps[idx], nx = steps[idx + 1], k = s.k, r = st.current
  const rem = r.paused ? r.pauseRem : Math.max(0, r.endAt - Date.now())
  const sec = Math.ceil(rem / 1000)
  const preview = (k === 'rest' || k === 'ready') && !!nx
  const cues = (preview ? nx.c : s.c) || []
  const target = preview ? nx : s
  const exId = target?.k === 'work' ? target.x : undefined
  const prog = 100 * clamp((cum[idx] + (s.d * 1000 - rem) / 1000) / total, 0, 1)
  const NextCard = () => nx ? <div className="p-next"><span className="eyebrow">Ensuite</span><b>{nx.k === 'rest' ? 'Repos' : nx.n}</b></div> : null

  return (
    <div className="player" style={{ ['--phase' as string]: `var(${PHASE_VAR[k]})` }} role="dialog" aria-modal="true" aria-label="Séance en cours">
      <div className="p-top">
        <button className="icon-btn" aria-label="Quitter la séance" onClick={async () => {
          const was = r.paused
          pause(true)
          if (await confirm('Quitter la séance ? Elle ne sera pas enregistrée.', 'Quitter')) onClose()
          else if (!was) pause(false)
        }}>{Icon.x}</button>
        <div className="p-prog"><i style={{ width: prog + '%' }} /></div>
        <button className="icon-btn" aria-label="Son" onClick={() => update({ sound: !me.sound })}>{me.sound ? Icon.on : Icon.off}</button>
      </div>
      <div className="p-body">
        <div className="p-left">
          <div className="p-kind">
            {PHASE_LABEL[k]}
            {(k === 'work' || k === 'rest') && <span> · tour {s.r}/{s.rounds} · {s.i}/{s.t}</span>}
          </div>
          <div className={'ring' + (exId ? ' sm' : '')}>
            <svg viewBox="0 0 200 200" aria-hidden="true">
              <circle className="trk" cx="100" cy="100" r="88" />
              <circle className="arc" cx="100" cy="100" r="88" strokeDasharray={C} strokeDashoffset={C * (1 - clamp(rem / (s.d * 1000), 0, 1))} />
            </svg>
            <div className="ring-num" aria-live="off">{sec}</div>
          </div>
          <h2 className="p-name">{k === 'rest' ? 'Repos' : s.n}</h2>
          {!preview && s.m && s.m.length > 0 && <div className="chips center">{s.m.map((m) => <span key={m} className="tag">{m}</span>)}</div>}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={idx} className="p-right" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {preview && <NextCard />}
            {exId && <Posture id={exId} up={!!target.up} />}
            <ul className="cues">{cues.map((c) => <li key={c}>{c}</li>)}</ul>
            {!preview && <NextCard />}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="p-ctrl">
        <button className="icon-btn" aria-label="Précédent" onClick={() => (Date.now() - r.stepStart > 2000 ? go(idx) : go(Math.max(0, idx - 1)))}>{Icon.prev}</button>
        <button className="icon-btn big" aria-label={r.paused ? 'Reprendre' : 'Pause'} onClick={() => pause(!r.paused)}>{r.paused ? Icon.play : Icon.pause}</button>
        <button className="icon-btn" aria-label="Passer" onClick={next}>{Icon.next}</button>
      </div>
    </div>
  )
}
