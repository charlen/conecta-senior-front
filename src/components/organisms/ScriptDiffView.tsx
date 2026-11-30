/**
 * Shows the difference between two script versions (CS-1065) in plain words: badges say
 * "nova", "removida", "alterada", "mudou de lugar" (never color alone) and each changed field
 * shows "Antes" and "Depois".
 */
import type { BlockDiff, FieldChange, QuestionDiff, ScriptDiff } from '../../utils/scriptDiff'
import { diffSummary } from '../../utils/scriptDiff'

const BADGE: Record<string, string> = {
  added: 'bg-green-100 text-green-900',
  removed: 'bg-red-100 text-red-900',
  changed: 'bg-amber-100 text-amber-900',
  moved: 'bg-slate-200 text-slate-800'
}

function Badge({ kind, children }: { kind: keyof typeof BADGE; children: React.ReactNode }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-lg font-bold ${BADGE[kind]}`}>{children}</span>
}

function Changes({ changes }: { changes: FieldChange[] }) {
  if (changes.length === 0) return null
  return (
    <dl className="mt-2 flex flex-col gap-3">
      {changes.map(c => (
        <div key={c.label}>
          <dt className="text-base font-semibold text-slate-800">{c.label}</dt>
          <dd className="mt-1 grid gap-2 md:grid-cols-2">
            <p className="whitespace-pre-line rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-base text-slate-900">
              <span className="block text-base font-bold uppercase tracking-wide text-red-800">Antes</span>
              {c.before}
            </p>
            <p className="whitespace-pre-line rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-base text-slate-900">
              <span className="block text-base font-bold uppercase tracking-wide text-green-800">Depois</span>
              {c.after}
            </p>
          </dd>
        </div>
      ))}
    </dl>
  )
}

const moveText = (m: { from: number; to: number }, what: string) => `Mudou de lugar: era ${what} ${m.from}, agora é ${what} ${m.to}`

function Question({ q }: { q: QuestionDiff }) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="flex flex-wrap items-center gap-2">
        {q.kind === 'added' && <Badge kind="added">Pergunta nova</Badge>}
        {q.kind === 'removed' && <Badge kind="removed">Pergunta removida</Badge>}
        {q.kind === 'changed' && q.changes.length > 0 && <Badge kind="changed">Pergunta alterada</Badge>}
        {q.kind === 'changed' && q.moved && <Badge kind="moved">{moveText(q.moved, 'a')}</Badge>}
      </p>
      <p className={`mt-1 text-base font-semibold ${q.kind === 'removed' ? 'text-slate-600 line-through' : 'text-slate-900'}`}>“{q.text || 'sem texto'}”</p>
      {q.kind === 'changed' && <Changes changes={q.changes} />}
    </li>
  )
}

function Block({ b }: { b: BlockDiff }) {
  return (
    <li className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <h4 className="flex flex-wrap items-center gap-2 text-lg font-bold text-slate-900">
        <span>Bloco “{b.title || 'sem título'}”</span>
        {b.kind === 'added' && <Badge kind="added">Bloco novo</Badge>}
        {b.kind === 'removed' && <Badge kind="removed">Bloco removido</Badge>}
        {b.kind === 'changed' && b.moved && <Badge kind="moved">{moveText(b.moved, 'o bloco')}</Badge>}
      </h4>
      {b.kind !== 'changed' ? (
        b.questions.length > 0 && (
          <ul className="mt-2 list-disc pl-6 text-base text-slate-800">
            {b.questions.map((t, i) => (
              <li key={i} className={b.kind === 'removed' ? 'line-through text-slate-600' : ''}>
                {t || 'sem texto'}
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          <Changes changes={b.changes} />
          {b.questions.length > 0 && (
            <ul className="mt-3 flex flex-col gap-2" aria-label={`Perguntas que mudaram no bloco ${b.title}`}>
              {b.questions.map(q => (
                <Question key={`${q.kind}:${q.id}`} q={q} />
              ))}
            </ul>
          )}
        </>
      )}
    </li>
  )
}

export function ScriptDiffView({ diff }: { diff: ScriptDiff }) {
  if (diff.empty) return <p className="mt-3 text-lg text-slate-700">As duas versões são iguais. Nada mudou.</p>
  return (
    <div className="mt-3 flex flex-col gap-4">
      <p className="text-lg font-semibold text-slate-900">Resumo: {diffSummary(diff)}.</p>
      {diff.general.length > 0 && (
        <section aria-labelledby="diff-geral" className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <h4 id="diff-geral" className="text-lg font-bold text-slate-900">
            Nome e entrevistadora
          </h4>
          <Changes changes={diff.general} />
        </section>
      )}
      {diff.blocks.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label="Blocos que mudaram">
          {diff.blocks.map(b => (
            <Block key={`${b.kind}:${b.id}`} b={b} />
          ))}
        </ul>
      )}
    </div>
  )
}
