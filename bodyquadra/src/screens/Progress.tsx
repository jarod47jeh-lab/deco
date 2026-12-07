import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { ALL_GROUPS, EXERCISES, FEEL, SESSIONS, ZONE_LABEL } from '../data/exercises'
import { fmtDate, minutes, streak, weekStart } from '../lib/program'
import { useMe } from '../lib/store'
import { Count } from '../components/ui'
import { Top } from './Top'

export function Progress() {
  const me = useMe()
  const n = me.history.length
  const mins = Math.round(me.history.reduce((a, h) => a + h.d, 0) / 60)
  const ws = weekStart(Date.now())
  const weeks = Array.from({ length: 10 }, (_, i) => { const d = new Date(ws); d.setDate(d.getDate() - 7 * (9 - i)); return d.getTime() })
    .map((t) => { const d = new Date(t); return { l: d.getDate() + '/' + (d.getMonth() + 1), n: me.history.filter((h) => weekStart(h.t) === t).length } })
  const weight = me.checkins.filter((c) => c.kg).map((c) => { const d = new Date(c.t); return { l: d.getDate() + '/' + (d.getMonth() + 1), kg: c.kg } })
  // Répartition des groupes travaillés sur 30 jours
  const since = Date.now() - 30 * 864e5
  const vol: Record<string, number> = {}
  me.history.filter((h) => h.t >= since).forEach((h) => (h.ex || []).forEach((x) => { const g = EXERCISES[x]?.g; if (g) vol[g] = (vol[g] || 0) + 1 }))
  const maxVol = Math.max(1, ...Object.values(vol))
  const recent = me.history.slice().reverse().slice(0, 40)
  const str = streak(me)

  return (
    <>
      <Top title="Progrès" />
      <section className="tiles t4">
        <div className="tile"><b><Count value={n} /></b><span>Séances</span></div>
        <div className="tile"><b><Count value={mins} /></b><span>Minutes</span></div>
        <div className="tile"><b><Count value={n ? Math.round(mins / n) : 0} /></b><span>Min / séance</span></div>
        <div className="tile"><b><Count value={str} /></b><span>Semaines d'affilée</span></div>
      </section>
      <div className="cols">
        <div className="col">
          <section className="card">
            <div className="eyebrow">Séances par semaine</div>
            <div style={{ height: 190 }} role="img" aria-label="Séances par semaine sur 10 semaines">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeks} margin={{ top: 14, right: 4, left: -26, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="l" axisLine={false} tickLine={false} interval={0} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                  <YAxis allowDecimals={false} domain={[0, Math.max(me.freq + 1, 4)]} axisLine={false} tickLine={false} width={40} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                  <ReferenceLine y={me.freq} stroke="var(--work)" strokeDasharray="4 4" label={{ value: 'objectif ' + me.freq, position: 'insideTopRight', fill: 'var(--work)', fontSize: 11 }} />
                  <Bar dataKey="n" fill="var(--accent)" radius={[5, 5, 0, 0]} isAnimationActive={false} label={{ position: 'top', fontSize: 12, fill: 'var(--ink)' }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="card">
            <div className="eyebrow">Zones travaillées (30 jours)</div>
            {Object.keys(vol).length ? ALL_GROUPS.map((g) => (
              <div key={g} className="zone">
                <div className="zl"><span>{ZONE_LABEL[g]}</span><span className="small muted">{vol[g] || 0} exercices</span></div>
                <div className="meter"><i style={{ width: ((vol[g] || 0) / maxVol) * 100 + '%', background: me.zones.includes(g) || me.focus.includes(g) ? 'var(--work)' : 'var(--accent)' }} /></div>
              </div>
            )) : <p className="small muted">Fais quelques séances pour voir la répartition.</p>}
            <p className="small muted">En orange : tes zones prioritaires.</p>
          </section>
          {weight.length >= 2 && (
            <section className="card">
              <div className="eyebrow">Poids (bilans)</div>
              <div style={{ height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weight} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="l" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                    <YAxis domain={['dataMin - 2', 'dataMax + 2']} axisLine={false} tickLine={false} width={44} tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                    <Line dataKey="kg" stroke="var(--accent)" strokeWidth={3} dot={{ r: 4, fill: 'var(--accent)' }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </div>
        <div className="col">
          <div className="eyebrow">Historique</div>
          {n ? (
            <ul className="hist">
              {recent.map((h, i) => (
                <li key={h.t + '-' + i}>
                  <div><b>{SESSIONS[h.s]?.n ?? h.s}</b><div className="small muted">{fmtDate(h.t)} · niveau {h.l} · {minutes(h.d)} min</div></div>
                  {h.f && <span className="feel">{FEEL[h.f]}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="empty">Aucune séance pour l'instant. Lance la première depuis l'accueil.</p>}
        </div>
      </div>
    </>
  )
}
