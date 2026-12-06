import { motion } from 'motion/react'
import { ArrowRight, Database, ShieldCheck } from 'lucide-react'

import { Logo } from '../components/Shell'
import { useAuthStatus } from '../lib/api'

const AUTH_ERRORS: Record<string, string> = {
  access_denied: 'Die Anmeldung wurde abgebrochen.',
  state: 'Die Anmeldung ist abgelaufen. Bitte starte sie noch einmal.',
  token: 'ducklingAccount hat die Anmeldung nicht bestätigt. Bitte versuch es erneut.',
  profile: 'Dein Profil konnte nicht geladen werden. Bitte versuch es erneut.',
  provider: 'ducklingAccount hat einen Fehler gemeldet. Bitte versuch es erneut.',
  database: 'Die Datenbank ist noch nicht verbunden.',
  dev_disabled: 'Der Demo-Zugang ist deaktiviert, weil der echte Login eingerichtet ist.',
}

export function SignIn() {
  const { data: status } = useAuthStatus()
  const params = new URLSearchParams(window.location.search)
  const errorKey = params.get('authError')
  const reason = params.get('reason')
  const error = errorKey
    ? `${AUTH_ERRORS[errorKey] ?? 'Die Anmeldung hat nicht geklappt. Bitte versuch es noch einmal.'}${reason ? ` (${reason})` : ''}`
    : null
  const path = window.location.pathname
  const returnTo = encodeURIComponent(path === '/' ? '/' : `${path}${window.location.search}`)
  const demo = status?.mode === 'development'

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center px-5 sm:px-8">
        <Logo />
      </header>
      <main className="mx-auto grid w-full max-w-[1120px] flex-1 items-center gap-12 px-5 pb-16 sm:px-8 lg:grid-cols-2">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="w-full max-w-[420px]">
          <h1 className="text-balance text-[40px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[52px]">Behalte, was du lernst</h1>
          <p className="mt-4 text-[16px] leading-relaxed text-muted">
            Karteikarten, Quizze und ein Fokus-Timer, die sich danach richten, was du vergisst. Melde dich an, um deine Bibliothek zu öffnen.
          </p>

          {error && (
            <p className="mt-6 rounded-control border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-danger">{error}</p>
          )}

          <a
            href={`/auth/clerk/signin?returnTo=${returnTo}`}
            className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-control bg-fg px-5 text-[15px] font-medium text-white transition-colors hover:bg-[#2a2838]"
          >
            <span className="grid size-5 place-items-center rounded-[6px] bg-white text-[12px] font-bold leading-none text-fg">d</span>
            Mit ducklingAccount anmelden
            <ArrowRight className="size-4" />
          </a>
          <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-faint">
            <ShieldCheck className="size-3.5" />
            Ein Konto für alle Geräte – sicherer Login über Clerk (OAuth).
          </p>

          {demo && (
            <div className="mt-6 rounded-card border border-dashed border-line-strong bg-surface p-4">
              <p className="text-[12.5px] leading-relaxed text-muted">
                Für lokale Tests ohne registrierten Callback gibt es den Demo-Zugang mit einem gemeinsamen Testkonto.
              </p>
              <a
                href={`/auth/dev/signin?returnTo=${returnTo}`}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-control bg-accent-soft px-3 text-[13px] font-medium text-accent transition-colors hover:bg-accent/10"
              >
                Demo-Zugang öffnen
                <ArrowRight className="size-3.5" />
              </a>
            </div>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 24, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: -2 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }} className="relative mx-auto hidden w-full max-w-[460px] lg:block">
          <div className="absolute inset-0 translate-x-4 translate-y-4 rotate-3 rounded-[28px] bg-accent-soft" />
          <div className="absolute inset-0 translate-x-2 translate-y-2 rotate-1 rounded-[28px] bg-surface shadow-card" />
          <div className="relative aspect-[5/3] rounded-[28px] bg-surface p-10 shadow-float">
            <p className="text-[13px] text-muted">Zellbiologie</p>
            <p className="mt-6 text-[34px] font-bold tracking-tight">Mitochondrium</p>
            <p className="mt-3 text-[16px] text-muted">Erzeugt ATP durch Zellatmung</p>
            <div className="absolute bottom-8 left-10 right-10 flex items-center justify-between text-[13px] text-faint">
              <span>12 von 16</span>
              <span className="inline-flex items-center gap-1.5 text-success">
                <span className="round size-2 rounded-full bg-success" />
                Beherrscht
              </span>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  )
}

export function SetupNeeded({ message }: { message: string }) {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="max-w-md text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-card bg-surface-2 text-muted">
          <Database className="size-5" />
        </div>
        <h1 className="mt-4 text-[20px] font-semibold tracking-tight">Fast geschafft</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{message}</p>
        <p className="mt-4 text-[13px] text-faint">Bitte den Agenten in Freebuff, D1-Speicher namens DB und R2-Speicher namens FILES hinzuzufügen, und deploye dann erneut.</p>
      </div>
    </div>
  )
}
