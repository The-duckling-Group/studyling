import { ArrowRight, Check, Download, Search, Store, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import type { MarketplaceListing } from '../../shared/types'
import { CurriculumBrowser } from '../components/Catalog'
import { Avatar, Badge, Button, EmptyState, Input, PageHeader, Skeleton, useToast } from '../components/ui'
import { api, useApiMutation, useMarketplace } from '../lib/api'
import { relativeTime } from '../lib/format'

export function Marketplace() {
  const [query, setQuery] = useState('')
  const { data, isLoading } = useMarketplace(query)
  const toast = useToast()
  const take = useApiMutation(
    (listingId: string) => api<{ deckId: string; alreadyImported: boolean }>(`/marketplace/${listingId}/import`, { method: 'POST' }),
    ['marketplace', 'decks', 'stats', 'me'],
    {
      onSuccess: (result) =>
        toast(result.alreadyImported ? 'Das Set ist schon in deiner Bibliothek' : 'Set übernommen'),
      onError: (error) => toast(error.message, 'danger'),
    },
  )
  const remove = useApiMutation((listingId: string) => api(`/marketplace/${listingId}`, { method: 'DELETE' }), ['marketplace'], {
    onSuccess: () => toast('Aus dem Marktplatz entfernt'),
    onError: (error) => toast(error.message, 'danger'),
  })
  const items = data?.items ?? []

  return (
    <div>
      <PageHeader title="Marktplatz" subtitle="Fertige Sets von Studyling und Lernsets von anderen Lernenden." />

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-muted" />
            <h2 className="text-[14px] font-semibold text-muted">Von der Community</h2>
          </div>
          {!isLoading && (
            <span className="text-[12px] text-faint">
              {items.length} {items.length === 1 ? 'Set' : 'Sets'}
            </span>
          )}
        </div>

        <div className="relative mt-3 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Titel, Beschreibung oder Name"
            aria-label="Marktplatz durchsuchen"
            className="pl-9"
          />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[196px] rounded-card" />)}
          {!isLoading &&
            items.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                busy={take.isPending && take.variables === listing.id}
                removing={remove.isPending && remove.variables === listing.id}
                onTake={() => take.mutate(listing.id)}
                onRemove={() => remove.mutate(listing.id)}
              />
            ))}
        </div>

        {!isLoading && items.length === 0 && (
          <EmptyState
            icon={<Store />}
            title={query ? 'Nichts gefunden' : 'Noch nichts von anderen geteilt'}
            description={
              query
                ? 'Versuch es mit einem anderen Suchbegriff.'
                : 'Öffne eines deiner Sets und wähle „Im Marktplatz teilen“, um es hier anzubieten.'
            }
          />
        )}

        <p className="mt-4 text-[12px] text-faint">Teilen: Set öffnen → Menü oben rechts → „Im Marktplatz teilen“. Übernommene Sets kannst du frei bearbeiten.</p>
      </section>

      <CurriculumBrowser />
    </div>
  )
}

function ListingCard({
  listing,
  busy,
  removing,
  onTake,
  onRemove,
}: {
  listing: MarketplaceListing
  busy: boolean
  removing: boolean
  onTake: () => void
  onRemove: () => void
}) {
  return (
    <article className="flex flex-col rounded-card bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar name={listing.author} hue={250} size={24} />
          <span className="truncate text-[12.5px] text-muted">{listing.author}</span>
        </div>
        {listing.isMine ? <Badge tone="accent">Dein Set</Badge> : <span className="shrink-0 text-[12px] tabular-nums text-faint">{relativeTime(listing.updatedAt)}</span>}
      </div>
      <h3 className="mt-3 text-[15px] font-semibold leading-snug">{listing.title}</h3>
      {listing.description && <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-muted">{listing.description}</p>}
      <p className="mt-3 flex items-center gap-3 text-[12px] tabular-nums text-faint">
        <span>{listing.cardCount} Karten</span>
        <span className="inline-flex items-center gap-1">
          <Download className="size-3.5" />
          {listing.imports}× übernommen
        </span>
      </p>
      <div className="mt-auto flex items-center gap-2 pt-4">
        {listing.importedDeckId ? (
          <Link
            to={`/decks/${listing.importedDeckId}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-tile px-2 text-[13px] font-medium text-success hover:bg-success-soft"
          >
            <Check className="size-4" />
            In deiner Bibliothek
            <ArrowRight className="size-3.5" />
          </Link>
        ) : listing.isMine ? (
          <Button size="sm" variant="ghost" onClick={onRemove} loading={removing} className="text-muted">
            <Trash2 />
            Entfernen
          </Button>
        ) : (
          <Button size="sm" variant="primary" className="w-full" onClick={onTake} loading={busy} disabled={busy}>
            <Download />
            Übernehmen
          </Button>
        )}
      </div>
    </article>
  )
}
