import { ExternalLink, LogOut, Target } from 'lucide-react'
import { useState } from 'react'

import { Avatar, Button, useToast } from '../components/ui'
import { api, useApiMutation, useMe } from '../lib/api'
import { cx } from '../lib/cx'

const ACCOUNT_URL = 'https://accounts.ducklingos.me/user'
const GOALS = [10, 20, 30, 50, 100]

export function Settings() {
  const { data: me } = useMe()
  const toast = useToast()
  const [goal, setGoal] = useState<number | null>(null)
  const saveGoal = useApiMutation((dailyGoal: number) => api<{ goal: number }>('/settings', { method: 'PATCH', json: { dailyGoal } }), ['me'], {
    onSuccess: () => toast('Tagesziel gespeichert'),
    onError: (error) => toast(error.message, 'danger'),
  })
  if (!me) return null
  const currentGoal = goal ?? me.goal

  return (
    <div className="mx-auto max-w-[640px]">
      <h1 className="text-[26px] font-bold tracking-[-0.02em]">Einstellungen</h1>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Konto</h2>
        <div className="mt-3 flex flex-wrap items-center gap-4 rounded-card bg-surface p-4 shadow-card">
          <Avatar name={me.user.name ?? me.user.email ?? 'You'} hue={250} src={me.user.picture} size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-medium">{me.user.name ?? 'Angemeldet'}</p>
            {me.user.email && <p className="truncate text-[13px] text-muted">{me.user.email}</p>}
          </div>
          <a
            href={ACCOUNT_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3.5 text-[13.5px] font-medium text-fg shadow-[0_1px_1px_rgb(20_20_24/0.04)] transition-colors hover:bg-surface-2"
          >
            Manage ducklingAccount
            <ExternalLink className="size-3.5 text-muted" />
          </a>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Lernziel</h2>
        <div className="mt-3 rounded-card bg-surface p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 text-[13px] text-muted">
              <Target className="size-4 text-accent" />
              So viele Karten willst du pro Tag schaffen.
            </p>
            <p className="text-[13px] tabular-nums text-muted">
              <span className="font-semibold text-fg">{me.today.cards}</span> / {currentGoal} heute
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Tagesziel">
            {GOALS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={currentGoal === value}
                disabled={saveGoal.isPending}
                onClick={() => {
                  setGoal(value)
                  saveGoal.mutate(value)
                }}
                className={cx(
                  'h-9 rounded-control px-3.5 text-[13px] font-medium transition-colors disabled:opacity-60',
                  currentGoal === value ? 'bg-fg text-white' : 'bg-surface-2 text-muted hover:text-fg',
                )}
              >
                {value} Karten
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Sitzung</h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface p-4 shadow-card">
          <p className="text-[13px] text-muted">Melde dich ab, um dein Konto auf diesem Gerät zu verlassen.</p>
          <form method="post" action="/auth/signout">
            <Button type="submit" variant="secondary">
              <LogOut />
              Abmelden
            </Button>
          </form>
        </div>
      </section>
    </div>
  )
}
