import { ExternalLink } from 'lucide-react'

import { Avatar } from '../components/ui'
import { useMe } from '../lib/api'

const ACCOUNT_URL = 'https://accounts.ducklingos.me/user'

export function Settings() {
  const { data: me } = useMe()
  if (!me) return null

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
    </div>
  )
}
