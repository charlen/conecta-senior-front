import { useEffect, useState } from 'react'
import { AdminPageTemplate } from '../../components/templates/AdminPageTemplate'
import { Button } from '../../components/atoms/Button'
import { Spinner } from '../../components/atoms/Spinner'
import { AdminApiError, getInterview, type InterviewDetail, type InterviewQuestion } from '../../services/adminApi'
import { formatDateTime } from '../../utils/adminFormat'
import { STATUS_LABEL } from './AdminEntrevistasPage'

const OUTCOME: Record<InterviewQuestion['resultado'], { label: string; className: string }> = {
  respondida: { label: 'Respondida', className: 'bg-green-100 text-green-900 border-green-300' },
  pulada: { label: 'Pulada', className: 'bg-amber-100 text-amber-900 border-amber-300' },
  nao_se_aplica: { label: 'Não se aplicava', className: 'bg-slate-100 text-slate-800 border-slate-300' },
  nao_chegou: { label: 'Não chegou nela', className: 'bg-slate-50 text-slate-700 border-slate-300' }
}

const DECISION: Record<string, string> = { aceitar: 'Aceita', editar: 'Editada e aceita', recusar: 'Recusada', '': 'Sem decisão ainda' }

function back() {
  window.location.href = '/admin/entrevistas'
}

/** /admin/entrevistas/:id (CS-1055): questions, transcripts, evaluations and the suggestions generated. */
export default function AdminEntrevistaDetalhePage({ id }: { id: number }) {
  const [data, setData] = useState<InterviewDetail | null>(null)
  const [error, setError] = useState<AdminApiError | null>(null)

  const load = () => {
    setError(null)
    getInterview(id)
      .then(setData)
      .catch(e => setError(e))
  }
  useEffect(load, [id])

  const st = data ? STATUS_LABEL[data.status] ?? { label: data.status, className: 'bg-slate-100 text-slate-800 border-slate-300' } : null

  return (
    <AdminPageTemplate current="/admin/entrevistas">
      <a
        href="/admin/entrevistas"
        onClick={e => {
          e.preventDefault()
          back()
        }}
        className="inline-flex min-h-[48px] items-center rounded-lg text-base font-semibold text-primary-dark hover:underline focus:outline-none focus:ring-4 focus:ring-primary/30"
      >
        ← Voltar para as entrevistas
      </a>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4">
          <p className="text-lg font-semibold text-red-900">{error.status === 404 ? 'Entrevista não encontrada' : 'Não foi possível abrir a entrevista'}</p>
          <p className="text-base text-red-900">{error.message}</p>
          {error.status !== 404 && (
            <Button size="md" variant="secondary" className="mt-2" onClick={load}>
              Tentar de novo
            </Button>
          )}
        </div>
      )}
      {!data && !error && (
        <p className="mt-6 flex items-center gap-3 text-lg text-slate-600" role="status">
          <Spinner /> Carregando…
        </p>
      )}

      {data && st && (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold text-slate-900">Entrevista de {data.candidato.nome}</h1>
            <span className={`rounded-full border px-2.5 py-0.5 text-base font-bold ${st.className}`}>{st.label}</span>
          </div>
          <dl className="mt-4 grid gap-x-6 gap-y-2 rounded-2xl border border-slate-200 bg-white p-5 text-base sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-slate-600">Perfil</dt>
              <dd className="break-all font-mono text-lg font-semibold">{data.candidato.perfil_id}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Começou em</dt>
              <dd className="font-semibold">{formatDateTime(data.iniciada_em)}</dd>
            </div>
            <div>
              <dt className="text-slate-600">{data.concluida_em ? 'Terminou em' : 'Última atividade'}</dt>
              <dd className="font-semibold">{formatDateTime(data.concluida_em ?? data.atualizada_em)}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Roteiro</dt>
              <dd className="font-semibold">
                Versão {data.roteiro_versao}
                {data.entrevistadora && <> · entrevistadora {data.entrevistadora}</>}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Respostas</dt>
              <dd className="font-semibold">
                {data.respostas} de {data.perguntas} perguntas · {data.aprofundamentos} aprofundamento(s) · {data.pulos} pulo(s)
              </dd>
            </div>
          </dl>

          <section aria-labelledby="det-perguntas" className="mt-6">
            <h2 id="det-perguntas" className="text-xl font-bold text-slate-900">
              Perguntas e respostas
            </h2>
            <ol className="mt-3 flex flex-col gap-3">
              {data.perguntas_roteiro.map((q, i) => {
                const o = OUTCOME[q.resultado]
                return (
                  <li key={q.id}>
                    <article aria-label={`Pergunta ${i + 1}`} className="rounded-2xl border border-slate-200 bg-white p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-lg font-bold uppercase tracking-wide text-slate-500">
                            Pergunta {i + 1} · {q.bloco}
                            {q.obrigatoria && ' · obrigatória'}
                          </p>
                          <h3 className="text-lg font-bold text-slate-900">{q.texto}</h3>
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-lg font-bold ${o.className}`}>{o.label}</span>
                      </div>
                      {q.aprofundamentos > 0 && (
                        <p className="mt-1 text-base font-semibold text-amber-900">
                          {q.aprofundamentos} aprofundamento{q.aprofundamentos > 1 ? 's' : ''}
                        </p>
                      )}
                      {q.falas.length > 0 && (
                        <ol className="mt-3 flex flex-col gap-3 border-l-4 border-slate-200 pl-4">
                          {q.falas.map((f, j) => (
                            <li key={j}>
                              <p className="text-lg text-slate-600">
                                {f.tipo === 'followup' ? 'Aprofundamento' : 'Pergunta'}: <span className="italic">“{f.pergunta_feita}”</span>
                              </p>
                              <p className="mt-1 text-lg text-slate-900">“{f.transcricao}”</p>
                              <p className="text-lg text-slate-600">
                                {f.origem === 'voice' ? 'Falou' : 'Escreveu'}
                                {f.em && <> · {formatDateTime(f.em)}</>}
                              </p>
                              <p className={`mt-1 text-base ${f.suficiente ? 'text-green-900' : 'text-amber-900'}`}>
                                <strong>Avaliação da IA:</strong> {f.suficiente ? 'resposta suficiente' : 'faltou algo'}
                                {f.avaliacao && <> · {f.avaliacao}</>}
                              </p>
                            </li>
                          ))}
                        </ol>
                      )}
                    </article>
                  </li>
                )
              })}
            </ol>
          </section>

          <section aria-labelledby="det-sugestoes" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 id="det-sugestoes" className="text-xl font-bold text-slate-900">
              Sugestões geradas para o perfil
            </h2>
            {data.sugestoes_geradas.length === 0 ? (
              <p className="mt-2 text-base text-slate-600">
                {data.terminou ? 'Nenhuma sugestão foi gerada nesta entrevista.' : 'As sugestões são geradas quando o candidato termina a entrevista.'}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.sugestoes_geradas.map(s => (
                  <li key={s.id} className="py-3">
                    <p className="text-lg font-bold uppercase tracking-wide text-slate-500">
                      {s.campo} · {s.bloqueada ? 'Bloqueada pela checagem de fatos' : DECISION[s.decisao] ?? s.decisao}
                    </p>
                    <p className="mt-1 text-lg text-slate-900">{s.sugerido}</p>
                    {s.explicacao && <p className="text-base text-slate-600">{s.explicacao}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </AdminPageTemplate>
  )
}
