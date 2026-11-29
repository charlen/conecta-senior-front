import { useEffect, useId, useRef, useState } from 'react'
import type { Suggestion, SuggestionDecision } from '../../types/aiResume'
import { nextOpenIndex, reviewSummaryText, type ReviewCounts } from '../../utils/suggestionReview'
import { Button } from '../atoms/Button'
import { IconCheckCircle, IconChevronLeft, IconChevronRight } from '../atoms/icons'
import { SuggestionCard, type SuggestionCardState, type SuggestionStatus } from './SuggestionCard'

export type ReviewItem = { suggestion: Suggestion; where: string; groupTitle: string; groupDescription: string }

type Props = {
  /** Suggestions in the order they are reviewed (the group order of the list view) */
  items: ReviewItem[]
  cards: Record<string, SuggestionCardState>
  /** Resolves with the new status, or null when the decision failed (the card shows the error) */
  onDecide: (id: string, decisao: SuggestionDecision, texto?: string) => Promise<SuggestionStatus | null>
  /** The matching jobs were recalculated after a change (said in the summary) */
  jobsRecalculated?: boolean
}

const DONE_NOTICE: Record<Exclude<SuggestionStatus, 'pendente'>, string> = {
  aceita: 'Você aceitou a sugestão e seu currículo foi atualizado.',
  editada: 'Você salvou o seu texto e seu currículo foi atualizado.',
  recusada: 'Você recusou a sugestão.',
  ja_decidida: 'Esta sugestão já tinha sido revisada antes.'
}

const linkButton =
  'inline-flex min-h-[56px] items-center justify-center rounded-2xl px-8 py-4 text-xl font-semibold focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30'

/**
 * "Uma de cada vez" (Titan CS-1027): one suggestion per screen with "Sugestão 3 de 7", a
 * progress bar and the group title; after a decision it moves to the next undecided one
 * (announced in a live region, focus on the new card title) and ends with a summary.
 * Blocked suggestions are shown once, with the reason and "Próxima".
 */
export function SuggestionReview({ items, cards, onDecide, jobsRecalculated = false }: Props) {
  const uid = useId()
  const statusOf = (i: number, override?: { index: number; status: SuggestionStatus }) =>
    override?.index === i ? override.status : (cards[items[i].suggestion.id]?.status ?? 'pendente')
  // Blocked suggestions can't be decided: they count as reviewed once they were on screen
  const [seen, setSeen] = useState<Set<string>>(() => new Set())
  const isOpen = (i: number, override?: { index: number; status: SuggestionStatus }) =>
    statusOf(i, override) === 'pendente' && !(items[i].suggestion.bloqueada && seen.has(items[i].suggestion.id))

  const [index, setIndex] = useState<number | 'fim'>(() => {
    const first = nextOpenIndex(items.map((_, i) => isOpen(i)), -1)
    return first < 0 ? 'fim' : first
  })
  const [notice, setNotice] = useState('')
  const sectionRef = useRef<HTMLElement>(null)
  const summaryRef = useRef<HTMLHeadingElement>(null)
  const moveFocus = useRef(false)

  const current = index === 'fim' ? null : items[index]

  useEffect(() => {
    if (current?.suggestion.bloqueada) setSeen(prev => (prev.has(current.suggestion.id) ? prev : new Set(prev).add(current.suggestion.id)))
  }, [current])

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    // The header ("Sugestão 3 de 7") goes to the top of the screen; the focus to the card title
    sectionRef.current?.scrollIntoView({ block: 'start' })
    const target = index === 'fim' ? summaryRef.current : sectionRef.current?.querySelector<HTMLElement>('article h4')
    target?.focus({ preventScroll: true })
  }, [index])

  const go = (next: number | 'fim', message = '') => {
    setNotice(message)
    moveFocus.current = true
    setIndex(next)
  }

  const decide = async (i: number, decisao: SuggestionDecision, texto?: string) => {
    const status = await onDecide(items[i].suggestion.id, decisao, texto)
    if (!status || status === 'pendente') return
    const next = nextOpenIndex(items.map((_, j) => isOpen(j, { index: i, status })), i)
    const done = DONE_NOTICE[status]
    go(
      next < 0 ? 'fim' : next,
      next < 0 ? `${done} Você chegou ao fim das sugestões.` : `${done} Agora, a sugestão ${next + 1} de ${items.length}: ${items[next].where}.`
    )
  }

  const reviewable = items.filter(it => !it.suggestion.bloqueada)
  const counts: ReviewCounts = { aceita: 0, editada: 0, recusada: 0, ja_decidida: 0 }
  reviewable.forEach(it => {
    const st = cards[it.suggestion.id]?.status ?? 'pendente'
    if (st !== 'pendente') counts[st]++
  })
  const pending = reviewable.filter(it => (cards[it.suggestion.id]?.status ?? 'pendente') === 'pendente').length
  const blocked = items.length - reviewable.length
  const positionId = `${uid}-posicao`
  const groupId = `${uid}-grupo`

  return (
    <div>
      {/* On the summary the notice is only read (its heading gets the focus): one box per screen */}
      <div role="status" aria-live="polite" className={index === 'fim' ? 'sr-only' : undefined}>
        {notice && (
          <p className="mb-6 flex items-start gap-3 rounded-2xl border-2 border-green-700 bg-green-50 p-5 text-xl leading-relaxed text-slate-900">
            <IconCheckCircle size={28} className="mt-0.5 text-green-800" />
            <span>{notice}</span>
          </p>
        )}
      </div>

      {current && index !== 'fim' ? (
        <section ref={sectionRef} aria-labelledby={groupId} className="scroll-mt-28 space-y-4">
          <div>
            <p id={positionId} className="text-xl font-bold text-slate-900">
              Sugestão {index + 1} de {items.length}
            </p>
            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
              <div className="h-full bg-[#2563eb]" style={{ width: `${Math.round(((index + 1) / items.length) * 100)}%` }} />
            </div>
            <h3 id={groupId} className="mt-5 text-2xl font-bold text-slate-900">{current.groupTitle}</h3>
            <p className="mt-1 text-xl text-slate-800">{current.groupDescription}</p>
          </div>

          <SuggestionCard
            key={current.suggestion.id}
            suggestion={current.suggestion}
            where={current.where}
            status={cards[current.suggestion.id]?.status ?? 'pendente'}
            busy={cards[current.suggestion.id]?.busy ?? false}
            error={cards[current.suggestion.id]?.error ?? null}
            titleDescribedBy={positionId}
            onDecide={(d, t) => void decide(index, d, t)}
          />

          <nav aria-label="Navegar entre as sugestões" className="grid grid-cols-2 gap-3 border-t-2 border-slate-200 pt-5 md:flex md:justify-between">
            {index > 0 ? (
              <Button variant="secondary" className="inline-flex items-center justify-center gap-2 px-4 md:min-w-[220px]" onClick={() => go(index - 1)}>
                <IconChevronLeft size={28} />
                Anterior
              </Button>
            ) : (
              <span />
            )}
            <Button
              variant={isOpen(index) && !current.suggestion.bloqueada ? 'secondary' : 'primary'}
              className="inline-flex items-center justify-center gap-2 px-4 md:min-w-[220px]"
              disabled={cards[current.suggestion.id]?.busy ?? false}
              onClick={() => go(index + 1 < items.length ? index + 1 : 'fim')}
            >
              Próxima
              <IconChevronRight size={28} />
            </Button>
          </nav>
        </section>
      ) : (
        <section ref={sectionRef} aria-labelledby={`${uid}-fim`} className="scroll-mt-28 rounded-3xl border-2 border-slate-300 bg-white p-6 md:p-8">
            <h3 id={`${uid}-fim`} ref={summaryRef} tabIndex={-1} className="text-2xl font-bold text-slate-900 focus:outline-none">
              {pending === 0 ? 'Pronto! Você revisou todas as sugestões' : 'Resumo das sugestões'}
            </h3>
            <p className="mt-3 text-xl leading-relaxed text-slate-900">{reviewSummaryText(counts)}</p>
          {jobsRecalculated && (
            <p className="mt-2 text-xl leading-relaxed text-slate-900">Seu currículo foi atualizado e suas vagas compatíveis foram recalculadas.</p>
          )}
            {blocked > 0 && (
              <p className="mt-2 text-xl leading-relaxed text-slate-800">
                {blocked === 1
                  ? '1 sugestão não foi aplicada porque poderia mudar o sentido do que você contou.'
                  : `${blocked} sugestões não foram aplicadas porque poderiam mudar o sentido do que você contou.`}
              </p>
            )}
            {pending > 0 && (
              <div className="mt-4 rounded-2xl border-2 border-amber-600 bg-amber-50 p-5">
                <p className="text-xl leading-relaxed text-slate-900">
                  {pending === 1 ? 'Ainda falta 1 sugestão para você decidir.' : `Ainda faltam ${pending} sugestões para você decidir.`}
                </p>
                <Button
                  variant="primary"
                  className="mt-4 w-full md:w-auto"
                  onClick={() => go(nextOpenIndex(items.map((_, i) => isOpen(i)), -1))}
                >
                  Revisar as que faltam
                </Button>
              </div>
            )}
            <div className="mt-6 flex flex-col gap-3 md:flex-row">
              <a href="#diag-title" className={`${linkButton} bg-[#2563eb] text-white hover:brightness-95`}>
                Ver seu perfil hoje
              </a>
              <a href="/vagas" className={`${linkButton} border border-slate-300 bg-white text-slate-800 hover:bg-slate-50`}>
                Ver minhas vagas
              </a>
            </div>
            {items.length > 0 && (
              <Button variant="secondary" className="mt-3 inline-flex w-full items-center justify-center gap-2 md:w-auto" onClick={() => go(items.length - 1)}>
                <IconChevronLeft size={28} />
                Rever as sugestões
              </Button>
            )}
        </section>
      )}
    </div>
  )
}
