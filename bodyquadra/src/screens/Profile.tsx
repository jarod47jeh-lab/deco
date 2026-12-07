import { useState } from 'react'
import { toast } from 'sonner'
import { ALL_GROUPS, ZONE_LABEL, type Group, type Limit } from '../data/exercises'
import { EXPERIENCE, GEAR, GOALS, LIMITS, MOMENTS, update, useMe, useStore, type Duration, type Experience, type Gear, type Goal, type Moment } from '../lib/store'
import { deletePhoto } from '../lib/photos'
import { confirm } from '../components/ui'
import { Multi, Options } from './Onboarding'
import { Top, newProfileRequest } from './Top'

export function Profile() {
  const me = useMe()
  const del = useStore((s) => s.deleteProfile)
  const importAll = useStore((s) => s.importAll)
  const [m, setM] = useState({ name: me.name, age: String(me.age), h: String(me.h), kg: String(me.kg || '') })
  const num = (s: string) => parseFloat(s.replace(',', '.'))

  const saveId = () => {
    const a = num(m.age), h = num(m.h), k = num(m.kg)
    if (!m.name.trim()) return toast.error('Entre un prénom.')
    if (!(a >= 18 && a <= 100)) return toast.error('Âge entre 18 et 100 ans.')
    if (!(h >= 120 && h <= 230)) return toast.error('Taille en cm, entre 120 et 230.')
    if (m.kg && !(k >= 30 && k <= 250)) return toast.error('Poids en kg, entre 30 et 250.')
    update({ name: m.name.trim().slice(0, 30), age: Math.round(a), h: Math.round(h), kg: m.kg ? Math.round(k * 10) / 10 : 0 })
    toast.success('Profil mis à jour.')
  }

  const exportData = () => {
    const s = useStore.getState()
    const blob = new Blob([JSON.stringify({ app: 'bodyquadra', v: 1, active: s.active, users: s.users }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'bodyquadra-' + new Date().toISOString().slice(0, 10) + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const importData = async (f?: File) => {
    if (!f) return
    try {
      const data = JSON.parse(await f.text())
      if (!(await confirm('Remplacer tous les profils de cet appareil par ceux du fichier ?', 'Importer'))) return
      if (importAll(data)) toast.success('Données importées.')
      else toast.error('Fichier non reconnu.')
    } catch { toast.error('Fichier illisible.') }
  }

  return (
    <>
      <Top title="Profil" />
      <div className="cols">
        <div className="col">
          <section className="card">
            <div className="eyebrow">Identité</div>
            <label className="lbl"><span className="small muted">Prénom</span><input className="field" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></label>
            <div className="grid3">
              {([['age', 'Âge'], ['h', 'Taille (cm)'], ['kg', 'Poids (kg)']] as const).map(([k, l]) => (
                <label key={k} className="lbl"><span className="small muted">{l}</span><input className="field" type="number" inputMode="decimal" value={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.value })} /></label>
              ))}
            </div>
            <button className="btn small" onClick={saveId}>Enregistrer</button>
          </section>
          <section className="card">
            <div className="eyebrow">Objectif</div>
            <Options<Goal> value={me.goal} set={(v) => update({ goal: v })} items={(Object.keys(GOALS) as Goal[]).map((k) => [k, GOALS[k].n])} cols={2} />
            <div className="eyebrow">Niveau de départ</div>
            <Options<Experience> value={me.experience} set={(v) => update({ experience: v })} items={([1, 2, 3] as Experience[]).map((k) => [k, EXPERIENCE[k].n])} cols={3} />
          </section>
          <section className="card">
            <div className="eyebrow">Rythme</div>
            <Options<number> cols={4} value={me.freq} set={(v) => update({ freq: v })} items={[[2, '2 / sem.'], [3, '3 / sem.'], [4, '4 / sem.'], [5, '5 / sem.']]} />
            <Options<Duration> cols={4} value={me.duration} set={(v) => update({ duration: v })} items={([15, 20, 30, 45] as Duration[]).map((k) => [k, k + ' min'])} />
            <div className="eyebrow">Moment préféré</div>
            <Options<Moment> cols={2} value={me.moment} set={(v) => update({ moment: v })} items={(Object.keys(MOMENTS) as Moment[]).map((k) => [k, MOMENTS[k]])} />
          </section>
        </div>
        <div className="col">
          <section className="card">
            <div className="eyebrow">Matériel</div>
            <Multi<Gear> value={me.gear} set={(v) => update({ gear: v })} items={(Object.keys(GEAR) as Gear[]).map((k) => [k, GEAR[k]])} />
            <div className="eyebrow">Zones prioritaires</div>
            <Multi<Group> max={3} value={me.zones} set={(v) => update({ zones: v })} items={ALL_GROUPS.map((g) => [g, ZONE_LABEL[g]])} />
            <div className="eyebrow">Zones sensibles</div>
            <Multi<Limit> value={me.limits} set={(v) => update({ limits: v })} items={(Object.keys(LIMITS) as Limit[]).map((k) => [k, LIMITS[k]])} />
          </section>
          <section className="card">
            <div className="eyebrow">Réglages</div>
            <button className="switch" aria-pressed={me.sound} onClick={() => update({ sound: !me.sound })}><span>Sons et vibrations</span><span className="sw" /></button>
            <button className="btn ghost small" onClick={() => newProfileRequest.open()}>Ajouter un profil</button>
            <button className="btn ghost small" onClick={exportData}>Exporter mes données</button>
            <label className="btn ghost small">Importer des données<input type="file" accept="application/json" hidden onChange={(e) => { importData(e.target.files?.[0]); e.target.value = '' }} /></label>
            <button className="btn ghost small" onClick={async () => {
              if (await confirm("Effacer l'historique de séances et repartir du niveau de départ ? Les bilans photo sont conservés.", 'Effacer')) update({ history: [], adj: 0, lastAdjAt: 0, mode: 'auto' })
            }}>Effacer mon historique</button>
            <button className="btn ghost small danger-text" onClick={async () => {
              if (!(await confirm(`Supprimer le profil de ${me.name}, son historique et ses photos ?`, 'Supprimer'))) return
              me.checkins.forEach((c) => Object.values(c.photos).forEach((k) => k && deletePhoto(k)))
              del(me.id)
            }}>Supprimer ce profil</button>
            <p className="small muted">Tes données restent sur cet appareil (navigateur). Exporte-les pour les transférer sur un autre appareil.</p>
          </section>
        </div>
      </div>
    </>
  )
}
