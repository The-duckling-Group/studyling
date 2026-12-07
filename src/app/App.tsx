import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { Shell } from './components/Shell'
import { Spinner, ToastProvider } from './components/ui'
import { ApiError, useMe } from './lib/api'
import { Achievements } from './pages/Achievements'
import { Course } from './pages/Course'
import { Deck } from './pages/Deck'
import { DeckEditor } from './pages/DeckEditor'
import { Discover } from './pages/Discover'
import { Flashcards } from './pages/Flashcards'
import { Focus } from './pages/Focus'
import { Glossary } from './pages/Glossary'
import { Learn } from './pages/Learn'
import { Lesson } from './pages/Lesson'
import { Library } from './pages/Library'
import { Marketplace } from './pages/Marketplace'
import { Match } from './pages/Match'
import { Settings } from './pages/Settings'
import { SetupNeeded, SignIn } from './pages/SignIn'
import { StatsPage } from './pages/Stats'
import { TestRun } from './pages/TestRun'
import { Tests } from './pages/Tests'

const client = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 15_000 } } })

function Gate() {
  const me = useMe()
  if (me.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }
  if (me.error instanceof ApiError && me.error.status === 401) return <SignIn />
  if (me.error) return <SetupNeeded message={me.error.message} />
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Library />} />
        <Route path="discover" element={<Discover />} />
        <Route path="courses/:id" element={<Course />} />
        <Route path="courses/:id/glossar" element={<Glossary />} />
        <Route path="tests" element={<Tests />} />
        <Route path="decks/:id" element={<Deck />} />
        <Route path="decks/:id/edit" element={<DeckEditor />} />
        <Route path="marketplace" element={<Marketplace />} />
        <Route path="focus" element={<Focus />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="achievements" element={<Achievements />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="decks/:id/flashcards" element={<Flashcards />} />
      <Route path="decks/:id/learn" element={<Learn />} />
      <Route path="decks/:id/match" element={<Match />} />
      <Route path="courses/:id/lessons/:lessonId" element={<Lesson />} />
      <Route path="tests/:deckId/run" element={<TestRun />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <BrowserRouter>
          <Gate />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}
