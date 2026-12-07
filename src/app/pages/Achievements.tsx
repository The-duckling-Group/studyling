import { Award, BookOpen, Check, ClipboardCheck, Clock, Flame, GraduationCap, Layers, Languages, Rocket, Sparkles, Star, Trophy } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { Badge, Card, PageHeader, Skeleton } from '../components/ui'
import { useCourses, useDecks, useMe, useStats, useTests } from '../lib/api'
import { cx } from '../lib/cx'

type BadgeSpec = {
  id: string
  title: string
  detail: string
  icon: LucideIcon
  value: number
  target: number
  unit: string
}

type Category = {
  id: string
  title: string
  icon: LucideIcon
  badges: BadgeSpec[]
}

const plural = (value: number, one: string, many: string) => (value === 1 ? one : many)

export function Achievements() {
  const stats = useStats()
  const courses = useCourses()
  const tests = useTests()
  const decks = useDecks()
  const me = useMe()

  if (stats.isLoading || courses.isLoading) {
    return (
      <div>
        <Skeleton className="h-8 w-48" />
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-[104px] rounded-card" />
          ))}
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-[132px] rounded-card" />
          ))}
        </div>
      </div>
    )
  }

  const courseList = courses.data?.items ?? []
  const sessions = stats.data?.sessions ?? 0
  const longestStreak = stats.data?.longestStreak ?? 0
  const streak = me.data?.streak ?? stats.data?.streak ?? 0
  const mastered = stats.data?.cardsMastered ?? 0
  const cardsTotal = stats.data?.cardsTotal ?? 0
  const minutes = stats.data?.minutes ?? 0
  const lessonsDone = courseList.reduce((sum, course) => sum + course.completed, 0)
  const startedCourses = courseList.filter((course) => course.completed > 0).length
  const finishedCourses = courseList.filter((course) => course.lessonCount > 0 && course.completed >= course.lessonCount).length
  const testCount = tests.data?.items.length ?? 0
  const deckCount = decks.data?.items.length ?? 0

  const categories: Category[] = [
    {
      id: 'start',
      title: 'Erste Schritte',
      icon: Rocket,
      badges: [
        {
          id: 'first-session',
          title: 'Der Anfang',
          detail: 'Schließe deine erste Lerneinheit ab – ganz egal in welchem Modus.',
          icon: Rocket,
          value: sessions,
          target: 1,
          unit: 'Einheiten',
        },
        {
          id: 'first-lesson',
          title: 'Erste Lektion',
          detail: 'Schaffe die erste Lektion in einem Sprachkurs.',
          icon: BookOpen,
          value: lessonsDone,
          target: 1,
          unit: 'Lektionen',
        },
        {
          id: 'first-test',
          title: 'Erste Prüfung',
          detail: 'Schreibe deinen ersten Test über ein eigenes Set.',
          icon: ClipboardCheck,
          value: testCount,
          target: 1,
          unit: 'Tests',
        },
      ],
    },
    {
      id: 'streak',
      title: 'Serie',
      icon: Flame,
      badges: [
        {
          id: 'streak-3',
          title: 'Drei Tage dran',
          detail: 'Lerne an drei Tagen hintereinander.',
          icon: Flame,
          value: streak,
          target: 3,
          unit: 'Tage',
        },
        {
          id: 'streak-7',
          title: 'Eine Woche',
          detail: 'Halte deine Serie sieben Tage lang.',
          icon: Sparkles,
          value: streak,
          target: 7,
          unit: 'Tage',
        },
        {
          id: 'streak-30',
          title: 'Ein Monat',
          detail: 'Bleib dreißig Tage in Folge dabei.',
          icon: Trophy,
          value: streak,
          target: 30,
          unit: 'Tage',
        },
      ],
    },
    {
      id: 'practice',
      title: 'Fleiß',
      icon: Star,
      badges: [
        {
          id: 'sessions-10',
          title: 'Zehn Einheiten',
          detail: 'Zehn abgeschlossene Lernrunden sammeln sich schnell.',
          icon: Layers,
          value: sessions,
          target: 10,
          unit: 'Einheiten',
        },
        {
          id: 'sessions-50',
          title: 'Fünfzig Einheiten',
          detail: 'Fünfzig Runden – du bleibst wirklich dran.',
          icon: Award,
          value: sessions,
          target: 50,
          unit: 'Einheiten',
        },
        {
          id: 'sessions-100',
          title: 'Hundert Einheiten',
          detail: 'Hundert Lernrunden sind geschafft.',
          icon: Trophy,
          value: sessions,
          target: 100,
          unit: 'Einheiten',
        },
        {
          id: 'minutes-60',
          title: 'Eine Stunde',
          detail: 'Insgesamt sechzig Minuten gelernt.',
          icon: Clock,
          value: minutes,
          target: 60,
          unit: 'Minuten',
        },
      ],
    },
    {
      id: 'knowledge',
      title: 'Wissen',
      icon: GraduationCap,
      badges: [
        {
          id: 'mastered-50',
          title: 'Fünfzig Karten',
          detail: 'Bringe fünfzig Karten in deine Bibliothek sicher.',
          icon: Star,
          value: mastered,
          target: 50,
          unit: 'Karten',
        },
        {
          id: 'mastered-200',
          title: 'Zweihundert Karten',
          detail: 'Zweihundert gemeisterte Karten!',
          icon: GraduationCap,
          value: mastered,
          target: 200,
          unit: 'Karten',
        },
        {
          id: 'decks-10',
          title: 'Zehn eigene Sets',
          detail: 'Baue dir eine Bibliothek mit zehn Sets.',
          icon: Layers,
          value: deckCount,
          target: 10,
          unit: 'Sets',
        },
      ],
    },
    {
      id: 'languages',
      title: 'Sprachen',
      icon: Languages,
      badges: [
        {
          id: 'course-1',
          title: 'Erste Sprache',
          detail: 'Schließe die erste Lektion eines Sprachkurses ab.',
          icon: Languages,
          value: startedCourses,
          target: 1,
          unit: 'Kurse',
        },
        {
          id: 'course-3',
          title: 'Drei Sprachen',
          detail: 'Lerne in drei verschiedenen Sprachkursen.',
          icon: Languages,
          value: startedCourses,
          target: 3,
          unit: 'Kurse',
        },
        {
          id: 'course-5',
          title: 'Fünf Sprachen',
          detail: 'Probier alle fünf angebotenen Sprachen aus.',
          icon: Languages,
          value: startedCourses,
          target: 5,
          unit: 'Kurse',
        },
        {
          id: 'course-done',
          title: 'Ein Kurs komplett',
          detail: 'Schließe alle Lektionen eines Sprachkurses ab.',
          icon: Trophy,
          value: finishedCourses,
          target: 1,
          unit: 'Kurse',
        },
      ],
    },
  ]

  const allBadges = categories.flatMap((category) => category.badges)
  const earned = allBadges.filter((badge) => badge.value >= badge.target).length
  const percent = Math.round((earned / Math.max(1, allBadges.length)) * 100)

  const kpis = [
    { label: 'Aktuelle Serie', value: `${streak}`, note: `Rekord: ${longestStreak} ${plural(longestStreak, 'Tag', 'Tage')}` },
    { label: 'Lerneinheiten', value: `${sessions}`, note: `${minutes} ${plural(minutes, 'Minute', 'Minuten')} Lernzeit` },
    { label: 'Karten gemeistert', value: `${mastered}`, note: `von ${cardsTotal} Karten` },
  ]

  return (
    <div>
      <PageHeader title="Erfolge" subtitle={`${earned} von ${allBadges.length} Abzeichen erreicht – jedes zeigt dir, was als Nächstes kommt.`} />

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-[14px] font-semibold">
            <Award className="size-4 text-accent" />
            Deine Sammlung
          </p>
          <span className="text-[12.5px] tabular-nums text-muted">{percent} %</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-raised">
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-[12.5px] text-faint">
          Abzeichen sammelst du beim Lernen, in den Sprachkursen und in den Prüfungen. Nichts davon läuft ab.
        </p>
      </Card>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="flex h-[104px] flex-col justify-between p-4">
            <p className="text-[13px] text-muted">{kpi.label}</p>
            <p className="text-[26px] font-bold tracking-tight tabular-nums">{kpi.value}</p>
            <p className="text-[12px] text-faint">{kpi.note}</p>
          </Card>
        ))}
      </div>

      <div className="mt-9 flex flex-col gap-8">
        {categories.map((category) => {
          const Icon = category.icon
          const categoryEarned = category.badges.filter((badge) => badge.value >= badge.target).length
          return (
            <section key={category.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="flex items-center gap-2 text-[15.5px] font-semibold">
                  <Icon className="size-4 text-accent" />
                  {category.title}
                </h2>
                <span className="text-[12px] font-medium tabular-nums text-faint">
                  {categoryEarned} / {category.badges.length}
                </span>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {category.badges.map((badge) => {
                  const BadgeIcon = badge.icon
                  const done = badge.value >= badge.target
                  const ratio = Math.min(1, badge.value / Math.max(1, badge.target))
                  return (
                    <article
                      key={badge.id}
                      className={cx(
                        'flex gap-3 rounded-card p-4 shadow-card transition-colors',
                        done ? 'bg-surface' : 'bg-surface/70',
                      )}
                    >
                      <span
                        className={cx(
                          'grid size-11 shrink-0 place-items-center rounded-[14px]',
                          done ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-faint',
                        )}
                      >
                        <BadgeIcon className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className={cx('text-[14px] font-semibold leading-tight', !done && 'text-muted')}>{badge.title}</h3>
                          {done ? (
                            <Badge tone="success" className="shrink-0">
                              <Check className="size-3" />
                              erreicht
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{badge.detail}</p>
                        {!done && (
                          <div className="mt-2.5 flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                              <div className="h-full rounded-full bg-accent/70 transition-[width]" style={{ width: `${Math.round(ratio * 100)}%` }} />
                            </div>
                            <span className="shrink-0 text-[11px] tabular-nums text-faint">
                              {Math.min(badge.value, badge.target)} / {badge.target} {badge.unit}
                            </span>
                          </div>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
