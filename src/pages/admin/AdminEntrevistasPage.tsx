import { useCallback, useEffect, useState } from 'react'
import { AdminPageTemplate } from '../../components/templates/AdminPageTemplate'
import { Button } from '../../components/atoms/Button'
import { Spinner } from '../../components/atoms/Spinner'
import { getQuestionStats, listInterviews, type InterviewPage, type QuestionStat, type QuestionStats } from '../../services/adminApi'
import { formatDateTime } from '../../utils/adminFormat'

export const INTERVIEWS_PAGE_SIZE = 20

export const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  completed: { label: 'Terminou', className: 'bg-green-100 text-green-900 border-green-300' },
  in_progress: { label: 'Em andamento', className: 'bg-amber-100 text-amber-900 border-amber-300' },
  abandoned: { label: 'Desistiu', className: 'bg-slate-100 text-slate-800 border-slate-300' }
}

const pct = (v: number) => `${Math.round(v * 100)}%`
const avg = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function go(href: string) {
  window.location.href = href
}

function QuestionRow({ q }: { q: QuestionStat }) {
  return (
    <li className="py-3" aria-label={q.texto}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-semibold text-slate-900">{q.texto}</p>
          <p className="text-sm text-slate-600">
            {q.bloco} · <span className="font-mono">{q.id}</span>
          </p>
        </div>
        {q.atencao && <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-sm font-bold text-amber-900">Pede atenção</span>}
      </div>
      <p className="mt-1 text-base text-slate-700">
        Feita em {plural(q.sessoes, 'entrevista', 'entrevistas')} · <strong>{avg(q.media_aprofundamentos)}</strong> aprofundamento(s) em média ·{' '}
        <strong>{pct(q.taxa_pulo)}</strong> pularam ({q.pulos})
      </p>
    </li>
  )
}

/** /admin/entrevistas (CS-1055): interviews with voice consent, and the questions that confuse people. */
export default function AdminEntrevistasPage() {
  const params = new URLSearchParams(window.location.search)
  const [pagina, setPagina] = useState(Math.max(1, Number(params.get('pagina')) || 1))
  const [page, setPage] = useState<InterviewPage | null>(null)
  const [stats, setStats] = useState<QuestionStats | null>(null)
  const [error, setError] = useState('')
  const [statsError, setStatsError] = useState('')
  const [loading, setLoading] = useState(true)
  const [allQuestions, setAllQuestions] = useState(false)

  const load = useCallback((p: number) => {
    setLoading(true)
    setError('')
    listInterviews(p, INTERVIEWS_PAGE_SIZE)
      .then(setPage)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => load(pagina), [load, pagina])
  useEffect(() => {
    getQuestionStats()
      .then(setStats)
      .catch(e => setStatsError(e.message))
  }, [])

  const changePage = (p: number) => {
    setPagina(p)
    const url = p > 1 ? `/admin/entrevistas?pagina=${p}` : '/admin/entrevistas'
    window.history.replaceState(null, '', url)
    window.scrollTo({ top: 0 })
  }

  const totalPages = page ? Math.max(1, Math.ceil(page.total / page.por_pagina)) : 1
  const attention = stats?.perguntas.filter(q => q.atencao) ?? []
  const shownQuestions = allQuestions ? stats?.perguntas ?? [] : attention

  return (
    <AdminPageTemplate current="/admin/entrevistas">
      <h1 className="text-3xl font-bold text-slate-900">Entrevistas</h1>
      <p className="mt-2 text-lg text-slate-600">
        Entrevistas por voz feitas pelos candidatos, para achar perguntas confusas e ajustar o roteiro. Só aparecem as de quem aceitou o termo de voz; o candidato aparece só
        pelo nome.
      </p>

      <section aria-labelledby="ent-atencao" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 id="ent-atencao" className="text-xl font-bold text-slate-900">Perguntas que pedem atenção</h2>
        <p className="text-base text-slate-600">
          Muitos aprofundamentos ou muitos pulos costumam indicar uma pergunta confusa. Marcamos quando, em 3 ou mais entrevistas, a média passa de 1 aprofundamento ou 30% pulam.
        </p>
        {statsError && (
          <p role="alert" className="mt-3 text-base font-semibold text-red-800">
            {statsError}
          </p>
        )}
        {!stats && !statsError && (
          <p className="mt-3 flex items-center gap-3 text-base text-slate-600" role="status">
            <Spinner /> Calculando…
          </p>
        )}
        {stats && (
          <>
            <p className="mt-2 text-sm text-slate-600">Com base em {plural(stats.sessoes_consideradas, 'entrevista', 'entrevistas')}.</p>
            {shownQuestions.length === 0 ? (
              <p className="mt-3 text-base text-slate-700">
                {stats.perguntas.length === 0 ? 'Ainda não há respostas suficientes para comparar as perguntas.' : 'Nenhuma pergunta chama atenção agora.'}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100" aria-label={allQuestions ? 'Todas as perguntas' : 'Perguntas que pedem atenção'}>
                {shownQuestions.map(q => (
                  <QuestionRow key={q.id} q={q} />
                ))}
              </ul>
            )}
            {stats.perguntas.length > attention.length && (
              <Button size="md" variant="secondary" className="mt-3" aria-expanded={allQuestions} onClick={() => setAllQuestions(v => !v)}>
                {allQuestions ? 'Mostrar só as que pedem atenção' : `Ver todas as ${stats.perguntas.length} perguntas`}
              </Button>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="ent-lista" className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="ent-lista" className="text-xl font-bold text-slate-900">
            Entrevistas realizadas
          </h2>
          {page && page.total > 0 && <p className="text-base text-slate-600">{plural(page.total, 'entrevista', 'entrevistas')}</p>}
        </div>
        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4">
            <p className="text-base font-semibold text-red-900">Não foi possível carregar as entrevistas</p>
            <p className="text-base text-red-900">{error}</p>
            <Button size="md" variant="secondary" className="mt-2" onClick={() => load(pagina)}>
              Tentar de novo
            </Button>
          </div>
        )}
        {loading && !page && (
          <p className="mt-4 flex items-center gap-3 text-lg text-slate-600" role="status">
            <Spinner /> Carregando…
          </p>
        )}
        {page && page.itens.length === 0 && !error && (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-6">
            <p className="text-lg text-slate-700">Nenhuma entrevista por aqui ainda. Elas aparecem assim que um candidato com o termo de voz aceito começa a entrevista.</p>
          </div>
        )}
        {page && page.itens.length > 0 && (
          <ul className="mt-3 flex flex-col gap-3" aria-label="Entrevistas" aria-busy={loading}>
            {page.itens.map(s => {
              const st = STATUS_LABEL[s.status] ?? { label: s.status, className: 'bg-slate-100 text-slate-800 border-slate-300' }
              return (
                <li key={s.id}>
                  <article aria-label={`Entrevista de ${s.candidato.nome}`} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold text-slate-900">{s.candidato.nome}</h3>
                        <p className="break-all text-sm text-slate-600">
                          Perfil <span className="font-mono">{s.candidato.perfil_id}</span>
                        </p>
                      </div>
                      <span className={`rounded-full border px-2.5 py-0.5 text-sm font-bold ${st.className}`}>{st.label}</span>
                    </div>
                    <p className="mt-2 text-base text-slate-700">
                      {formatDateTime(s.iniciada_em)} · roteiro versão {s.roteiro_versao}
                    </p>
                    <p className="text-base text-slate-700">
                      {plural(s.respostas, 'resposta', 'respostas')} de {s.perguntas} perguntas · {plural(s.aprofundamentos, 'aprofundamento', 'aprofundamentos')} ·{' '}
                      {plural(s.pulos, 'pulo', 'pulos')}
                      {s.terminou && <> · {plural(s.sugestoes, 'sugestão gerada', 'sugestões geradas')}</>}
                    </p>
                    <a
                      href={`/admin/entrevistas/${s.id}`}
                      onClick={e => {
                        e.preventDefault()
                        go(`/admin/entrevistas/${s.id}`)
                      }}
                      className="mt-3 inline-flex min-h-[44px] items-center rounded-xl border border-slate-300 px-4 text-base font-semibold text-primary-dark hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-primary/30"
                    >
                      Ver a entrevista de {s.candidato.nome}
                    </a>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
        {page && totalPages > 1 && (
          <nav aria-label="Páginas" className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="md" variant="secondary" disabled={pagina <= 1 || loading} onClick={() => changePage(pagina - 1)}>
              Anteriores
            </Button>
            <span className="text-base text-slate-700" aria-live="polite">
              Página {pagina} de {totalPages}
            </span>
            <Button size="md" variant="secondary" disabled={pagina >= totalPages || loading} onClick={() => changePage(pagina + 1)}>
              Próximas
            </Button>
          </nav>
        )}
      </section>
    </AdminPageTemplate>
  )
}
