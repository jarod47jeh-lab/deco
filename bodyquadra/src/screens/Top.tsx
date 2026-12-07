import { useState } from 'react'
import { toast } from 'sonner'
import { useStore } from '../lib/store'
import { Icon, Sheet, cx } from '../components/ui'

export const newProfileRequest = { open: () => {} }

export function ProfileChip() {
  const [open, setOpen] = useState(false)
  const users = useStore((s) => s.users)
  const active = useStore((s) => s.active)
  const switchProfile = useStore((s) => s.switchProfile)
  const me = active ? users[active] : null
  if (!me) return null
  return (
    <>
      <button className="chipuser" onClick={() => setOpen(true)} aria-label={`Profil ${me.name}, changer de profil`}>
        <span className="av" aria-hidden="true">{me.name.slice(0, 1).toUpperCase()}</span>
        <span>{me.name}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <Sheet onClose={() => setOpen(false)} label="Changer de profil">
          <div className="eyebrow">Qui s'entraîne ?</div>
          <div className="stack">
            {Object.values(users).map((u) => (
              <button key={u.id} className={cx('prof', u.id === active && 'on')} aria-pressed={u.id === active}
                onClick={() => { switchProfile(u.id); setOpen(false); if (u.id !== active) toast('Profil de ' + u.name) }}>
                <span className="av big" aria-hidden="true">{u.name.slice(0, 1).toUpperCase()}</span>
                <span className="grow">{u.name}</span>
                {u.id === active && <span className="tag ok">Actif</span>}
              </button>
            ))}
          </div>
          {Object.keys(users).length < 8 && (
            <button className="btn ghost small" onClick={() => { setOpen(false); newProfileRequest.open() }}>{Icon.plus}<span>Nouveau profil</span></button>
          )}
          <button className="btn ghost small" onClick={() => setOpen(false)}>Fermer</button>
        </Sheet>
      )}
    </>
  )
}

export function Top({ title }: { title: string }) {
  return (
    <div className="top">
      <h1 className="brand title">{title}</h1>
      <div className="mobile-only"><ProfileChip /></div>
    </div>
  )
}
