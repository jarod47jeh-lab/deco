import { useState } from 'react'
import { EXERCISES, LEVELS, SESSIONS, SESSION_IDS, ZONE_LABEL, GROUP_FILTERS, type SessionId } from '../data/exercises'
import { allowed, buildList, buildSteps, levelOf, minutes, momentTip, nextSession, priorities, ROUNDS, streak, totalSec, variant, weekStart, whyNot } from '../lib/program'
import { update, useMe } from '../lib/store'
import { Posture } from '../components/Posture'
import { Count, Icon, cx } from '../components/ui'
import { Top } from './Top'

export function Home({ onStart, goBilan }: { onStart: (s: SessionId) => void; goBilan: () => void }) {
  const me = useMe()
  const sid = nextSession(me)
  const lv = levelOf(me)
  const L = LEVELS[lv]
  const steps = buildSteps(sid, me, lv)
  const list = buildList(sid, me)
  const n = me.history.length
  const ws = weekStart(Date.now())
  const days = [0, 0, 0, 0, 0, 0, 0]
  let week = 0
  me.history.forEach((h) => { if (weekStart(h.t) === ws) { week++; days[(new Date(h.t).getDay() + 6) % 7]++ } })
  const today = (new Date().getDay() + 6) % 7
  const mins = Math.round(me.history.reduce((a, h) => a + h.d, 0) / 60)
  const prog = me.mode === 'auto' && lv < 4 ? ((n % 4) / 4) * 100 : 100
  const progTxt = me.mode !== 'auto' ? 'Niveau fixé à la main. Repasse en automatique dans Séances.'
    : lv < 4 ? `Encore ${4 - (n % 4)} séance${4 - (n % 4) > 1 ? 's' : ''} avant le niveau ${lv + 1}.` : 'Niveau maximum atteint. Garde le rythme.'
  const prio = priorities(me)
  const last = me.checkins[me.checkins.length - 1]
  const old = last && Date.now() - last.t > 28 * 864e5
  const str = streak(me)
  const h = new Date().getHours()
  const hello = h < 6 ? 'Bonne nuit' : h < 18 ? 'Bonjour' : 'Bonsoir'

  return (
    <>
      <Top title={`${hello} ${me.name}`} />
      <div className="cols">
        <div className="col">
          <section className="hero" aria-label="Prochaine séance">
            <div className="eyebrow">{n ? 'Prochaine séance' : 'Première séance'}</div>
            <h1>{SESSIONS[sid].n}</h1>
            <p>{SESSIONS[sid].sub}</p>
            <div className="pills">
              <span className="pill">{minutes(totalSec(steps))} min</span>
              <span className="pill">{ROUNDS[me.duration]} tour{ROUNDS[me.duration] > 1 ? 's' : ''}</span>
              <span className="pill">{L.w} s effort · {L.r} s repos</span>
              <span className="pill">Niveau {lv}</span>
            </div>
            <ul className="exlist">
              {list.map((x) => {
                const v = variant(x, lv)
                return <li key={x}><span>{v.n}{v.up && <span className="up">cran +</span>}{prio.includes(EXERCISES[x].g) && <span className="fx">priorité</span>}</span></li>
              })}
            </ul>
            <button className="btn" onClick={() => onStart(sid)}>{Icon.play}<span>Lancer la séance</span></button>
          </section>
          {prio.length > 0 && (
            <section className="note"><b>Programme ciblé</b>
              <span>Zones en priorité : {prio.map((z) => ZONE_LABEL[z]).join(', ')}.</span></section>
          )}
        </div>
        <div className="col">
          <section className="card">
            <div className="row">
              <div className="eyebrow">Cette semaine</div>
              <div><b className="num24"><Count value={week} /></b><span className="muted small"> / {me.freq} séances</span></div>
            </div>
            <div className="week">
              {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
                <div key={i} className={cx('day', i === today && 'today')}><div className={cx('dot', days[i] > 0 && 'on')}>{days[i] || ''}</div>{d}</div>
              ))}
            </div>
            {str > 0 && <p className="streak">{Icon.flame}<span>{str} semaine{str > 1 ? 's' : ''} d'affilée à l'objectif</span></p>}
          </section>
          <section className="tiles">
            <div className="tile"><b><Count value={n} /></b><span>Séances</span></div>
            <div className="tile"><b><Count value={mins} /></b><span>Minutes</span></div>
            <div className="tile"><b>{lv}<small>/4</small></b><span>Niveau</span></div>
          </section>
          <section className="card">
            <div className="eyebrow">Progression</div>
            <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(prog)}><i style={{ width: prog + '%' }} /></div>
            <p className="small muted">{progTxt}</p>
          </section>
          <section className="card"><div className="eyebrow">Ton créneau</div><p>{momentTip(me)}</p></section>
          {(!last || old) && (
            <button className="card link" onClick={goBilan}>
              <div className="eyebrow">Bilan photo</div>
              <p className="small">{last ? 'Ton dernier bilan date de plus de 4 semaines. Refais-en un pour ajuster les exercices.' : 'Fais ton premier bilan pour que le programme cible tes zones à développer.'}</p>
            </button>
          )}
        </div>
      </div>
    </>
  )
}

export function Sessions({ onStart }: { onStart: (s: SessionId) => void }) {
  const me = useMe()
  const [tab, setTab] = useState<'s' | 'e'>('s')
  const [f, setF] = useState('tous')
  const lv = levelOf(me)
  const L = LEVELS[lv]
  const ids = Object.keys(EXERCISES)
  return (
    <>
      <Top title={tab === 's' ? 'Séances' : 'Exercices'} />
      <div className="seg c2" role="group" aria-label="Affichage">
        <button aria-pressed={tab === 's'} onClick={() => setTab('s')}>Séances</button>
        <button aria-pressed={tab === 'e'} onClick={() => setTab('e')}>Exercices ({ids.length})</button>
      </div>
      {tab === 's' ? (
        <>
          <section className="card">
            <div className="row"><div className="eyebrow">Niveau</div><span className="small muted">{me.mode === 'auto' ? 'Auto : niveau ' + lv : 'Fixé : niveau ' + lv}</span></div>
            <div className="seg c5" role="group" aria-label="Niveau">
              {(['auto', 1, 2, 3, 4] as const).map((m) => <button key={m} aria-pressed={me.mode === m} onClick={() => update({ mode: m })}>{m === 'auto' ? 'Auto' : m}</button>)}
            </div>
            <p className="small muted">Niveau {lv} : {L.w} s d'effort, {L.r} s de repos{lv >= 3 ? ', variantes plus dures' : ''}. Séances de {me.duration} min, {me.freq} fois par semaine.</p>
          </section>
          <div className="grid2">
            {SESSION_IDS.map((sid) => {
              const st = buildSteps(sid, me, lv)
              return (
                <article key={sid} className={cx('card sess', sid === nextSession(me) && 'next')}>
                  <div>
                    <div className="eyebrow">{minutes(totalSec(st))} min · {ROUNDS[me.duration]} tour{ROUNDS[me.duration] > 1 ? 's' : ''}{sid === nextSession(me) ? ' · prochaine' : ''}</div>
                    <h3>{SESSIONS[sid].n}</h3>
                    <p className="small muted">{SESSIONS[sid].sub}</p>
                  </div>
                  <ol>{buildList(sid, me).map((x) => <li key={x}>{variant(x, lv).n}</li>)}</ol>
                  <button className="btn small" onClick={() => onStart(sid)}>{Icon.play}<span>Lancer</span></button>
                </article>
              )
            })}
          </div>
        </>
      ) : (
        <>
          <div className="chips" role="group" aria-label="Filtrer">
            {GROUP_FILTERS.map(([k, l]) => <button key={k} className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
          </div>
          <div className="grid2">
            {ids.filter((x) => f === 'tous' || EXERCISES[x].g === f).map((x) => <ExCard key={x} id={x} ok={allowed(x, me)} why={whyNot(x, me)} />)}
          </div>
        </>
      )}
    </>
  )
}

function ExCard({ id, ok, why }: { id: string; ok: boolean; why: string }) {
  const e = EXERCISES[id]
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  return (
    <details className={cx('ex', !ok && 'dim')} onToggle={(ev) => setOpen((ev.currentTarget as HTMLDetailsElement).open)}>
      <summary>
        <div><b>{e.n}</b><span className="small muted">{e.m.join(' · ')}</span></div>
        <span className="tags">{!ok && <span className="tag warn">{why}</span>}<span className={cx('tag', e.e === 'TRX' && 'trx')}>{e.e}</span></span>
      </summary>
      <div className="body">
        {open && <Posture id={id} up={up} />}
        <ul>{(up && e.up ? e.up.c : e.c).map((c) => <li key={c}>{c}</li>)}</ul>
        {e.up && (
          <div className="chips" role="group" aria-label="Version">
            <button className="chip" aria-pressed={!up} onClick={() => setUp(false)}>Standard</button>
            <button className="chip" aria-pressed={up} onClick={() => setUp(true)}>{e.up.n}</button>
          </div>
        )}
      </div>
    </details>
  )
}
