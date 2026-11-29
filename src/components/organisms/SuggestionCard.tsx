import { useId, useState } from 'react'
import type { Suggestion, SuggestionDecision } from '../../types/aiResume'
import { splitDiff } from '../../utils/textDiff'
import { Button } from '../atoms/Button'
import { DiffText } from '../molecules/DiffText'
import { EXPERIENCE_ORDER_FIELD, OrderEditor, OrderList, orderLines } from '../molecules/ExperienceOrder'

export type SuggestionStatus = 'pendente' | 'aceita' | 'editada' | 'recusada' | 'ja_decidida'

export type SuggestionCardState = { status: SuggestionStatus; busy: boolean; error: string | null }

type Props = {
  suggestion: Suggestion
  /** Where it goes, in plain words ("Resumo", "Experiência: Contadora sênior") */
  where: string
  status: SuggestionStatus
  busy: boolean
  error: string | null
  onDecide: (decisao: SuggestionDecision, texto?: string) => void
  /** Id of a text read with the title when it gets focus ("Sugestão 3 de 7" in the one-at-a-time review) */
  titleDescribedBy?: string
}

const DONE_TEXT: Record<Exclude<SuggestionStatus, 'pendente'>, string> = {
  aceita: 'Você aceitou esta sugestão. Seu currículo foi atualizado.',
  editada: 'Você salvou o seu texto. Seu currículo foi atualizado.',
  recusada: 'Você recusou esta sugestão. O texto original continua no seu currículo.',
  ja_decidida: 'Esta sugestão já tinha sido revisada antes.'
}

/** One suggestion: ANTES / DEPOIS with the changes highlighted, "Por que" and the decision (CS-0957..0961). */
export function SuggestionCard({ suggestion: s, where, status, busy, error, onDecide, titleDescribedBy }: Props) {
  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [draft, setDraft] = useState(s.sugerido)
  const [answer, setAnswer] = useState('')
  const [emptyError, setEmptyError] = useState<string | null>(null)
  const uid = useId()
  const titleId = `${uid}-titulo`
  const fieldId = `${uid}-campo`
  // tabIndex -1: the one-at-a-time review moves the focus here after each decision
  const title = (
    <h4 id={titleId} tabIndex={-1} aria-describedby={titleDescribedBy} className="text-xl font-bold text-slate-900 focus:outline-none">
      {where}
    </h4>
  )

  if (status !== 'pendente') {
    const tone = status === 'recusada' || status === 'ja_decidida' ? 'border-slate-300 bg-slate-50' : 'border-green-700 bg-green-50'
    return (
      <article aria-labelledby={titleId} className={`rounded-3xl border-2 p-6 ${tone}`}>
        {title}
        <p role="status" className="mt-2 text-xl leading-relaxed text-slate-900">
          <span aria-hidden="true" className="font-bold">{status === 'aceita' || status === 'editada' ? '✓ ' : ''}</span>
          {status === 'editada' && s.campo === EXPERIENCE_ORDER_FIELD ? 'Você salvou a nova ordem. Seu currículo foi atualizado.' : DONE_TEXT[status]}
        </p>
      </article>
    )
  }

  if (s.bloqueada) {
    return (
      <article aria-labelledby={titleId} className="rounded-3xl border-2 border-amber-600 bg-amber-50 p-6">
        {title}
        <p className="mt-3 text-xl leading-relaxed text-slate-900">
          <strong>Não aplicamos esta sugestão porque</strong> {s.motivo_bloqueio || 'ela poderia mudar o sentido do que você contou.'}
        </p>
        <p className="mt-2 text-xl text-slate-800">Seu texto continua como está.</p>
      </article>
    )
  }

  const diff = splitDiff(s.original, s.sugerido)
  // CS-0968: the order of the experiences is shown as numbered lists and edited with Subir/Descer
  const isOrder = s.campo === EXPERIENCE_ORDER_FIELD

  const validate = (value: string, message: string) => {
    if (value.trim()) return true
    setEmptyError(message)
    document.getElementById(fieldId)?.focus()
    return false
  }

  return (
    <article aria-labelledby={titleId} className="rounded-3xl border-2 border-slate-300 bg-white p-4 md:p-8">
      {title}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 md:p-5">
          <p className="text-lg font-bold uppercase tracking-wide text-slate-700">Antes</p>
          {isOrder ? <OrderList lines={orderLines(s.original)} /> : (
            <p className="mt-2 whitespace-pre-line text-xl leading-relaxed text-slate-900">
              <DiffText parts={diff.before} />
            </p>
          )}
        </div>
        <div className="rounded-2xl border-2 border-green-700 bg-white p-4 md:p-5">
          <p className="text-lg font-bold uppercase tracking-wide text-green-800">Depois</p>
          {isOrder ? <OrderList lines={orderLines(s.sugerido)} before={orderLines(s.original)} /> : (
            <p className="mt-2 whitespace-pre-line text-xl leading-relaxed text-slate-900">
              <DiffText parts={diff.after} />
            </p>
          )}
        </div>
      </div>

      {s.explicacao && (
        <div className="mt-4 rounded-2xl bg-blue-50 p-4 md:p-5">
          <p className="text-xl leading-relaxed text-slate-900">
            <strong>Por que:</strong> {s.explicacao}
          </p>
        </div>
      )}

      {error && <p role="alert" className="mt-4 rounded-2xl border-2 border-red-700 bg-red-50 p-4 text-xl text-red-900">{error}</p>}

      {s.precisa_info ? (
        <div className="mt-6">
          <label htmlFor={fieldId} className="block text-xl font-bold text-slate-900">
            Precisamos de uma informação sua: {s.precisa_info.pergunta}
          </label>
          <p className="mt-1 text-lg text-slate-700">A IA não inventa: só usamos o que você responder.</p>
          <textarea
            id={fieldId}
            value={answer}
            onChange={e => {
              setAnswer(e.target.value)
              setEmptyError(null)
            }}
            aria-invalid={!!emptyError}
            aria-describedby={emptyError ? `${fieldId}-erro` : undefined}
            className="mt-3 min-h-[120px] w-full rounded-2xl border-2 border-slate-400 bg-white p-4 text-xl focus:border-[#2563eb] focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30"
          />
          {emptyError && <p id={`${fieldId}-erro`} className="mt-2 text-xl font-semibold text-red-800">{emptyError}</p>}
          <div className="mt-4 flex flex-col gap-3 md:flex-row">
            <Button variant="primary" disabled={busy} onClick={() => validate(answer, 'Escreva sua resposta para continuar.') && onDecide('aceitar', answer.trim())}>
              Enviar resposta
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => onDecide('recusar')}>Recusar</Button>
          </div>
        </div>
      ) : mode === 'edit' && isOrder ? (
        <OrderEditor
          initial={orderLines(s.sugerido)}
          busy={busy}
          onSave={lines => onDecide('editar', lines.join('\n'))}
          onCancel={() => setMode('view')}
        />
      ) : mode === 'edit' ? (
        <div className="mt-6">
          <label htmlFor={fieldId} className="block text-xl font-bold text-slate-900">Seu texto</label>
          <p className="mt-1 text-lg text-slate-700">Mude o que quiser e salve.</p>
          <textarea
            id={fieldId}
            autoFocus
            value={draft}
            onChange={e => {
              setDraft(e.target.value)
              setEmptyError(null)
            }}
            aria-invalid={!!emptyError}
            aria-describedby={emptyError ? `${fieldId}-erro` : undefined}
            className="mt-3 min-h-[160px] w-full rounded-2xl border-2 border-slate-400 bg-white p-4 text-xl leading-relaxed focus:border-[#2563eb] focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30"
          />
          {emptyError && <p id={`${fieldId}-erro`} className="mt-2 text-xl font-semibold text-red-800">{emptyError}</p>}
          <div className="mt-4 flex flex-col gap-3 md:flex-row">
            <Button variant="primary" disabled={busy} onClick={() => validate(draft, 'O texto não pode ficar vazio.') && onDecide('editar', draft.trim())}>
              Salvar meu texto
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => { setMode('view'); setDraft(s.sugerido); setEmptyError(null) }}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3 md:flex-row">
          <Button variant="primary" disabled={busy} onClick={() => onDecide('aceitar')}>
            {busy ? 'Guardando…' : 'Aceitar'}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => setMode('edit')}>{isOrder ? 'Mudar a ordem' : 'Editar'}</Button>
          <Button variant="secondary" disabled={busy} onClick={() => onDecide('recusar')}>Recusar</Button>
        </div>
      )}
    </article>
  )
}
