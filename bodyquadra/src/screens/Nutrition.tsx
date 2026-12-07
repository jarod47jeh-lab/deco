import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { FOODS, HABITS, MEALS, PLATE, PROTEIN } from '../data/nutrition'
import { GOALS, update, useMe, type Day } from '../lib/store'
import { Count, Icon, cx } from '../components/ui'
import { Top } from './Top'

export const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
const EMPTY: Day = { w: 0, p: 0, h: [] }

export function Nutrition() {
  const me = useMe()
  const key = dayKey()
  const day = me.days?.[key] ?? EMPTY
  const kg = me.kg || 70
  const trained = me.history.some((h) => dayKey(h.t) === key)
  const [pl, ph] = PROTEIN[me.goal]
  const prot = Math.round((kg * (pl + ph)) / 2 / 5) * 5
  const glasses = Math.round((kg * 33 + (trained ? 500 : 0)) / 250)
  const plate = PLATE[me.goal]

  const set = (f: (d: Day) => Partial<Day>) => update((p) => {
    const days = { ...(p.days || {}) }
    const cur = days[key] ?? EMPTY
    days[key] = { ...cur, ...f(cur) }
    // garde 60 jours
    const keys = Object.keys(days).sort()
    keys.slice(0, Math.max(0, keys.length - 60)).forEach((k) => delete days[k])
    return { days }
  })
  const week = Array.from({ length: 7 }, (_, i) => {
    const t = Date.now() - (6 - i) * 864e5
    const d = me.days?.[dayKey(t)]
    return { l: new Date(t).toLocaleDateString('fr-FR', { weekday: 'narrow' }), n: d ? d.h.length + (d.w >= glasses ? 1 : 0) + (d.p >= prot ? 1 : 0) : 0, today: i === 6 }
  })
  const max = HABITS.length + 2

  return (
    <>
      <Top title="Nutrition" />
      <div className="cols">
        <div className="col">
          <section className="card">
            <div className="row"><div className="eyebrow">Aujourd'hui</div><span className="small muted">{trained ? 'Jour d\'entraînement' : 'Jour de repos'}</span></div>
            <div className="tiles">
              <div className="tile"><b><Count value={day.w} /><small>/{glasses}</small></b><span>Verres d'eau</span></div>
              <div className="tile"><b><Count value={day.p} /><small> g</small></b><span>Protéines / {prot} g</span></div>
              <div className="tile"><b><Count value={day.h.length} /><small>/{HABITS.length}</small></b><span>Habitudes</span></div>
            </div>
            <div className="water" role="group" aria-label="Verres d'eau">
              {Array.from({ length: glasses }, (_, i) => (
                <button key={i} className={cx('glass', i < day.w && 'on')} aria-label={'Verre ' + (i + 1)} aria-pressed={i < day.w} onClick={() => set((d) => ({ w: d.w === i + 1 ? i : i + 1 }))} />
              ))}
            </div>
            <div className="bar"><i style={{ width: Math.min(100, (day.p / prot) * 100) + '%', background: day.p >= prot ? 'var(--rest)' : 'var(--accent)' }} /></div>
            <div className="stack">
              {HABITS.map(([k, l]) => {
                const on = day.h.includes(k)
                return (
                  <button key={k} className="switch habit" aria-pressed={on} onClick={() => set((d) => ({ h: on ? d.h.filter((x) => x !== k) : [...d.h, k] }))}>
                    <span>{l}</span><span className={cx('tick', on && 'on')}>{on && Icon.check}</span>
                  </button>
                )
              })}
            </div>
          </section>
          <section className="card">
            <div className="eyebrow">Ajouter des protéines</div>
            <p className="small muted">Touche ce que tu as mangé : une estimation suffit.</p>
            <div className="chips">
              {FOODS.map(([k, l, g]) => (
                <button key={k} className="chip food" onClick={() => { set((d) => ({ p: d.p + g })); toast(`+${g} g de protéines`) }}><span>{l}</span><span className="tag">{g} g</span></button>
              ))}
            </div>
            {day.p > 0 && <button className="linkbtn" onClick={() => set(() => ({ p: 0 }))}>Remettre les protéines à zéro</button>}
          </section>
          <section className="card">
            <div className="eyebrow">Ces 7 derniers jours</div>
            <div className="week">
              {week.map((d, i) => (
                <div key={i} className={cx('day', d.today && 'today')}>
                  <span className="dot" style={{ background: d.n ? `color-mix(in srgb, var(--rest) ${Math.round((d.n / max) * 100)}%, transparent)` : undefined, borderColor: d.n ? 'var(--rest)' : undefined }}>{d.n || ''}</span>
                  <span>{d.l}</span>
                </div>
              ))}
            </div>
            <p className="small muted">Points du jour : habitudes cochées, plus 1 si l'eau est atteinte et 1 si les protéines le sont.</p>
          </section>
        </div>
        <div className="col">
          <section className="card">
            <div className="eyebrow">Tes repères</div>
            <p className="small muted">Pour l'objectif « {GOALS[me.goal].n.toLowerCase()} », à {kg} kg.</p>
            <ul className="tips">
              <li><b>Protéines :</b> {Math.round(kg * pl)} à {Math.round(kg * ph)} g par jour, soit environ {Math.round(prot / 3)} g à chacun des 3 repas.</li>
              <li><b>Eau :</b> environ {(kg * 0.033).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} L par jour, 0,5 L de plus les jours de séance.</li>
              <li><b>Après la séance :</b> un repas ou une collation avec des protéines dans les 2 heures.</li>
              <li><b>Régularité :</b> 3 repas à heures proches chaque jour aident plus que n'importe quel complément.</li>
            </ul>
          </section>
          <section className="card">
            <div className="eyebrow">L'assiette type</div>
            <div className="plate-wrap">
              <Plate leg={plate.leg} prot={plate.prot} fec={plate.fec} />
              <ul className="legend2">
                <li><i style={{ background: 'var(--rest)' }} />Légumes</li>
                <li><i style={{ background: 'var(--work)' }} />Protéines</li>
                <li><i style={{ background: 'var(--warm)' }} />Féculents</li>
              </ul>
            </div>
            <p className="small">{plate.note}</p>
          </section>
          <section className="card">
            <div className="eyebrow">Idées de journée</div>
            <div className="stack">
              {MEALS[me.goal].map((m, i) => (
                <motion.div key={m.n} className="meal" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
                  <b>{m.n}</b><span className="small">{m.d}</span>
                </motion.div>
              ))}
            </div>
          </section>
          <p className="small muted">Repères généraux pour adultes en bonne santé. En cas de maladie, de grossesse ou de régime particulier, demande l'avis d'un médecin ou d'un diététicien.</p>
        </div>
      </div>
    </>
  )
}

function Plate({ leg, prot, fec }: { leg: number; prot: number; fec: number }) {
  const tot = leg + prot + fec, r = 70, c = 2 * Math.PI * r
  let off = 0
  const seg = [[leg, 'var(--rest)'], [prot, 'var(--work)'], [fec, 'var(--warm)']] as const
  return (
    <svg viewBox="0 0 200 200" className="plate" role="img" aria-label={`Assiette : ${Math.round((leg / tot) * 100)} % légumes, ${Math.round((prot / tot) * 100)} % protéines, ${Math.round((fec / tot) * 100)} % féculents`}>
      <circle cx="100" cy="100" r="96" fill="var(--surface2)" />
      {seg.map(([v, col], i) => {
        const len = (v / tot) * c
        const el = <motion.circle key={i} cx="100" cy="100" r={r} fill="none" stroke={col} strokeWidth="44" strokeDasharray={`${len} ${c}`} strokeDashoffset={-off} transform="rotate(-90 100 100)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 * i }} />
        off += len
        return el
      })}
      <circle cx="100" cy="100" r="46" fill="var(--surface)" />
    </svg>
  )
}
