import { GraduationCap, Send, Sparkles } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { TUTOR_NAME, answerTutor, type TutorCard, type TutorReply } from '../../shared/tutor'
import { Button, Drawer, Input } from './ui'

type Message = { id: number; question: string; reply: TutorReply }

/**
 * Der integrierte Lehrer: erklärt Karten und Merksätze des aktuellen Themas.
 * Er arbeitet mit den Inhalten, die gerade auf dem Bildschirm sind – deshalb
 * bekommt er die Karten der Lektion bzw. des Sets als Kontext.
 */
export function TutorPanel({
  cards,
  subject,
  notes,
  label = 'Frag den Lernbuddy',
}: {
  cards: TutorCard[]
  subject?: string
  notes?: string[]
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [thread, setThread] = useState<Message[]>([])

  function ask(text: string) {
    const trimmed = text.trim()
    if (!trimmed) return
    const reply = answerTutor(trimmed, cards, { subject, notes })
    setThread((items) => [...items, { id: Date.now() + Math.random(), question: trimmed, reply }])
    setQuestion('')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    ask(question)
  }

  const quick = cards.length > 0 ? [cards[0].term, cards[1]?.term].filter(Boolean) : []

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 z-40 inline-flex h-11 items-center gap-2 rounded-full bg-fg px-4 text-[13px] font-semibold text-white shadow-pop transition-transform hover:-translate-y-0.5 sm:bottom-6 sm:right-6"
      >
        <GraduationCap className="size-4" />
        {label}
      </button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={TUTOR_NAME}
        width={440}
        header={
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-tile bg-accent-soft text-accent">
              <GraduationCap className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold">{TUTOR_NAME}</p>
              <p className="truncate text-[11.5px] text-faint">Erklärt aus deinen Karten{subject ? ` · ${subject}` : ''}</p>
            </div>
          </div>
        }
      >
        <div className="flex min-h-full flex-col p-4">
          {thread.length === 0 ? (
            <div className="rounded-card bg-surface-2 p-4">
              <p className="flex items-center gap-2 text-[13.5px] font-semibold">
                <Sparkles className="size-4 text-accent" />
                Ich bin dein Lernbuddy.
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                Ich erkläre dir Begriffe aus diesem Thema, gebe Beispiele und rechne einfache Aufgaben. Frag mich einfach – ich antworte mit den Karten, die du gerade lernst.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {quick.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => ask(`Erklär mir: ${term}`)}
                    className="rounded-tile bg-surface px-2.5 py-1.5 text-[12px] font-medium shadow-card hover:text-accent"
                  >
                    {term}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => ask('Gib mir einen Lerntipp')}
                  className="rounded-tile bg-surface px-2.5 py-1.5 text-[12px] font-medium shadow-card hover:text-accent"
                >
                  Lerntipp
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {thread.map((message) => (
                <div key={message.id}>
                  <p className="ml-auto w-fit max-w-[85%] rounded-[16px] rounded-br-[6px] bg-fg px-3.5 py-2 text-[13px] text-white">{message.question}</p>
                  <div className="mt-2 rounded-card bg-surface-2 p-3.5">
                    <p className="text-[13px] font-semibold">{message.reply.intro}</p>
                    {message.reply.steps.length > 0 && (
                      <ul className="mt-2 flex flex-col gap-1.5">
                        {message.reply.steps.map((step, i) => (
                          <li key={i} className="flex gap-2 text-[12.5px] leading-relaxed text-muted">
                            <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" />
                            {step}
                          </li>
                        ))}
                      </ul>
                    )}
                    {message.reply.examples.length > 0 && (
                      <div className="mt-2.5 flex flex-col gap-1 border-t border-line pt-2.5">
                        {message.reply.examples.map((example, i) => (
                          <p key={i} className="text-[12px] leading-relaxed text-muted">
                            {example}
                          </p>
                        ))}
                      </div>
                    )}
                    {message.reply.tip && (
                      <p className="mt-2.5 rounded-[10px] bg-warning-soft px-2.5 py-1.5 text-[12px] text-warning">Tipp: {message.reply.tip}</p>
                    )}
                    {message.reply.related.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {message.reply.related.map((card) => (
                          <button
                            key={card.term}
                            type="button"
                            onClick={() => ask(`Erklär mir: ${card.term}`)}
                            className="rounded-tile bg-surface px-2 py-1 text-[11.5px] font-medium shadow-card hover:text-accent"
                          >
                            {card.term}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <form onSubmit={submit} className="sticky bottom-0 mt-4 flex items-center gap-2 bg-surface pt-2">
            <Input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Was möchtest du wissen?" aria-label="Frage an den Lernbuddy" />
            <Button type="submit" variant="primary" size="icon" aria-label="Frage senden" disabled={!question.trim()}>
              <Send />
            </Button>
          </form>
          <p className="mt-2 text-center text-[11px] text-faint">Antworten entstehen aus deinen Karten und den Merksätzen – ohne Internet.</p>
        </div>
      </Drawer>
    </>
  )
}
