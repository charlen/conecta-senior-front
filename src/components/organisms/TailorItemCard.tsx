import { useId, useState } from 'react'
import type { TailorItem } from '../../types/jobPrep'
import { splitDiff } from '../../utils/textDiff'
import { Button } from '../atoms/Button'
import { DiffText } from '../molecules/DiffText'

export type TailorDecision = { status: 'pendente' | 'aceita' | 'editada' | 'mantida'; texto: string }

type Props = {
  item: TailorItem
  /** Where it goes, in plain words ("Resumo", "Experiência: Contadora sênior") */
  where: string
  decision: TailorDecision
  onDecide: (d: TailorDecision) => void
}

const PLACEHOLDER = '[?]'
const lowerFirst = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s)

const DONE: Record<Exclude<TailorDecision['status'], 'pendente'>, string> = {
  aceita: 'Você aceitou. Vai para o currículo desta vaga.',
  editada: 'Você escreveu o seu texto. Vai para o currículo desta vaga.',
  mantida: 'Você manteve o seu texto original.'
}

/**
 * One adapted field of the résumé for a job (#971): ANTES / DEPOIS with the changes
 * highlighted, "Por que" and the decision. Decisions are local until "Salvar"; the
 * base profile never changes.
 */
export function TailorItemCard({ item, where, decision, onDecide }: Props) {
  const needsInfo = !!item.precisa_info || item.sugerido.includes(PLACEHOLDER)
  const [mode, setMode] = useState<'view' | 'edit'>(needsInfo ? 'edit' : 'view')
  const [draft, setDraft] = useState(decision.texto || item.sugerido)
  const [error, setError] = useState<string | null>(null)
  const uid = useId()
  const titleId = `${uid}-titulo`
  const fieldId = `${uid}-campo`
  const title = (
    <h4 id={titleId} tabIndex={-1} className="text-xl font-bold text-slate-900 focus:outline-none">{where}</h4>
  )

  if (decision.status !== 'pendente') {
    const kept = decision.status === 'mantida'
    return (
      <article aria-labelledby={titleId} className={`rounded-3xl border-2 p-6 ${kept ? 'border-slate-300 bg-slate-50' : 'border-green-700 bg-green-50'}`}>
        {title}
        <p role="status" className="mt-2 text-xl leading-relaxed text-slate-900">
          <span aria-hidden="true" className="font-bold">{kept ? '' : '✓ '}</span>
          {DONE[decision.status]}
        </p>
        {!kept && <p className="mt-3 whitespace-pre-line text-xl leading-relaxed text-slate-800">{decision.texto}</p>}
        <Button variant="secondary" className="mt-4 w-full md:w-auto" onClick={() => onDecide({ status: 'pendente', texto: '' })}>
          Mudar minha decisão
        </Button>
      </article>
    )
  }

  if (item.bloqueada) {
    return (
      <article aria-labelledby={titleId} className="rounded-3xl border-2 border-amber-600 bg-amber-50 p-6">
        {title}
        <p className="mt-3 text-xl leading-relaxed text-slate-900">
          <strong>Não usamos esta sugestão porque</strong> {lowerFirst(item.motivo_bloqueio || 'ela traria uma informação que não está no seu perfil.')}
        </p>
        <p className="mt-2 text-xl text-slate-800">Seu texto original continua no currículo desta vaga.</p>
        <Button variant="secondary" className="mt-4 w-full md:w-auto" onClick={() => onDecide({ status: 'mantida', texto: '' })}>
          Entendi
        </Button>
      </article>
    )
  }

  const diff = splitDiff(item.original, item.sugerido)
  const save = () => {
    const t = draft.trim()
    if (!t) return fail('O texto não pode ficar vazio. Se preferir, mantenha o original.')
    if (t.includes(PLACEHOLDER)) return fail(`Troque ${PLACEHOLDER} pelo número certo ou apague esse trecho.`)
    onDecide({ status: 'editada', texto: t })
  }
  const fail = (msg: string) => {
    setError(msg)
    document.getElementById(fieldId)?.focus()
  }

  return (
    <article aria-labelledby={titleId} className="rounded-3xl border-2 border-slate-300 bg-white p-4 md:p-8">
      {title}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 md:p-5">
          <p className="text-lg font-bold uppercase tracking-wide text-slate-700">Hoje</p>
          <p className="mt-2 whitespace-pre-line text-xl leading-relaxed text-slate-900"><DiffText parts={diff.before} /></p>
        </div>
        <div className="rounded-2xl border-2 border-green-700 bg-white p-4 md:p-5">
          <p className="text-lg font-bold uppercase tracking-wide text-green-800">Para esta vaga</p>
          <p className="mt-2 whitespace-pre-line text-xl leading-relaxed text-slate-900"><DiffText parts={diff.after} /></p>
        </div>
      </div>
      {item.explicacao && (
        <div className="mt-4 rounded-2xl bg-blue-50 p-4 md:p-5">
          <p className="text-xl leading-relaxed text-slate-900"><strong>Por que:</strong> {item.explicacao}</p>
        </div>
      )}

      {mode === 'edit' ? (
        <div className="mt-6">
          <label htmlFor={fieldId} className="block text-xl font-bold text-slate-900">
            {needsInfo ? `Precisamos de uma informação sua: ${item.precisa_info?.pergunta || 'qual é o número certo?'}` : 'Seu texto'}
          </label>
          <p className="mt-1 text-lg text-slate-700">
            {needsInfo ? `Troque ${PLACEHOLDER} pelo número ou apague esse trecho. A IA não inventa números.` : 'Mude o que quiser.'}
          </p>
          <textarea
            id={fieldId}
            value={draft}
            onChange={e => { setDraft(e.target.value); setError(null) }}
            aria-invalid={!!error}
            aria-describedby={error ? `${fieldId}-erro` : undefined}
            className="mt-3 min-h-[160px] w-full rounded-2xl border-2 border-slate-400 bg-white p-4 text-xl leading-relaxed focus:border-[#2563eb] focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30"
          />
          {error && <p id={`${fieldId}-erro`} className="mt-2 text-xl font-semibold text-red-800">{error}</p>}
          <div className="mt-4 flex flex-col gap-3 md:flex-row">
            <Button variant="primary" onClick={save}>Usar meu texto</Button>
            {!needsInfo && <Button variant="secondary" onClick={() => { setMode('view'); setDraft(item.sugerido); setError(null) }}>Cancelar</Button>}
            <Button variant="secondary" onClick={() => onDecide({ status: 'mantida', texto: '' })}>Manter o original</Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3 md:flex-row">
          <Button variant="primary" onClick={() => onDecide({ status: 'aceita', texto: item.sugerido })}>Aceitar</Button>
          <Button variant="secondary" onClick={() => setMode('edit')}>Editar</Button>
          <Button variant="secondary" onClick={() => onDecide({ status: 'mantida', texto: '' })}>Manter o original</Button>
        </div>
      )}
    </article>
  )
}
