import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { CandidateMatchCard } from '../components/organisms/CandidateMatchCard'
import { RecruiterPageTemplate } from '../components/templates/RecruiterPageTemplate'
import { companyJobsApi, CandidatesRequestError } from '../services/companyJobsApi'
import type { JobCandidatesResponse } from '../types/jobCandidates'
import { modalityLabel } from '../utils/jobLabels'

// Filters run on the client: GET /jobs/:id/candidates accepts min_percent, but its `total`
// would then be the filtered count, which drives the header count and the empty state.
const FILTERS = [
  { value: 0, label: 'Todos' },
  { value: 60, label: '60% ou mais' },
  { value: 80, label: '80% ou mais' }
]

/** Reads the job id from /vagas/:id/candidatos (or the alias /empresa/vagas/:id/candidatos). */
function jobIdFromPath(path: string): string {
  const m = /^\/(?:empresa\/)?vagas\/([^/]+)\/candidatos\/?$/.exec(path)
  return m ? decodeURIComponent(m[1]) : ''
}

function countLabel(n: number): string {
  if (n === 0) return 'Nenhum candidato encontrado'
  return n === 1 ? '1 candidato, do mais compatível para o menos' : `${n} candidatos, do mais compatível para o menos`
}

export default function CandidatosVagaPage() {
  const jobId = jobIdFromPath(window.location.pathname)
  const [data, setData] = useState<JobCandidatesResponse | null>(null)
  const [error, setError] = useState<{ message: string; status: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [minPercent, setMinPercent] = useState(0)
  const [onlyApplied, setOnlyApplied] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await companyJobsApi.listCandidates(jobId))
    } catch (err) {
      const status = err instanceof CandidatesRequestError ? err.status : 0
      const message = err instanceof Error ? err.message : 'Não conseguimos carregar os candidatos agora.'
      setError({ message, status })
    } finally {
      setLoading(false)
    }
  }, [jobId])

  useEffect(() => {
    void load()
  }, [load])

  const visible = useMemo(
    () => (data?.candidates ?? []).filter(c => c.percent >= minPercent && (!onlyApplied || c.applied)),
    [data, minPercent, onlyApplied]
  )
  // Overall rank (the API returns the list from the most compatible to the least)
  const rank = useMemo(() => new Map((data?.candidates ?? []).map((c, i) => [c.profile_id, i + 1])), [data])
  const applied = visible.filter(c => c.applied)
  const suggested = visible.filter(c => !c.applied)
  const jobTitle = data?.job.title || 'Vaga'
  const jobMeta = [data?.job.location, modalityLabel(data?.job.modality)].filter(Boolean).join(' · ')

  return (
    <RecruiterPageTemplate current="/minhas-vagas">
      <div className="space-y-6">
        <a href="/minhas-vagas" className="text-lg font-semibold text-primary hover:underline focus:outline-none focus:ring-4 focus:ring-primary/30 rounded">
          ← Minhas vagas
        </a>

        <header className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-2">
          <p className="text-lg font-semibold text-primary">Candidatos por compatibilidade</p>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 break-words">
            {data ? jobTitle : loading ? 'Carregando vaga…' : 'Candidatos da vaga'}
          </h1>
          {jobMeta && <p className="text-base text-slate-600">{jobMeta}</p>}
          {data && data.vector_ready && (
            <p className="text-base font-semibold text-slate-800" data-testid="candidates-count">{countLabel(data.total)}</p>
          )}
          {data && data.vector_ready && (
            <p className="text-base font-semibold text-emerald-800" data-testid="applicants-count">
              {data.applicants_total === 0
                ? 'Ninguém se candidatou ainda. Abaixo estão os perfis mais compatíveis com a vaga.'
                : data.applicants_total === 1
                  ? '1 pessoa se candidatou a esta vaga.'
                  : `${data.applicants_total} pessoas se candidataram a esta vaga.`}
            </p>
          )}
          {data && data.total > 0 && (
            <p className="text-lg text-slate-500">
              A compatibilidade compara o texto da vaga com o perfil de cada pessoa. Use como ponto de partida para a conversa.
            </p>
          )}
        </header>

        {loading && (
          <div className="flex items-center justify-center gap-3 py-16 text-base text-slate-700">
            <Spinner /> Buscando os candidatos mais compatíveis…
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-base font-bold text-red-900">{error.status === 403 ? 'Acesso não permitido' : 'Algo deu errado'}</p>
              <p className="mt-0.5 text-lg text-red-800">{error.message}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              {error.status !== 403 && error.status !== 404 && error.status !== 401 && (
                <Button size="md" variant="primary" onClick={() => void load()}>Tentar novamente</Button>
              )}
              {error.status === 401 ? (
                <Button size="md" variant="primary" onClick={() => (window.location.href = '/entrar')}>Entrar novamente</Button>
              ) : (
                <Button size="md" variant="secondary" onClick={() => (window.location.href = '/minhas-vagas')}>Ver minhas vagas</Button>
              )}
            </div>
          </div>
        )}

        {!loading && data && !data.vector_ready && (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center space-y-3">
            <p className="text-lg font-bold text-slate-900">Estamos analisando esta vaga</p>
            <p className="mx-auto max-w-md text-base text-slate-600">
              Assim que a análise terminar, mostraremos aqui as pessoas mais compatíveis. Volte em alguns minutos.
            </p>
            <Button size="md" variant="secondary" onClick={() => void load()}>Atualizar</Button>
          </div>
        )}

        {!loading && data && data.vector_ready && data.total === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center space-y-3" data-testid="candidates-empty">
            <p className="text-lg font-bold text-slate-900">Ainda não há candidatos para esta vaga</p>
            <p className="mx-auto max-w-md text-base text-slate-600">
              Quando pessoas com perfil compatível se cadastrarem, elas aparecerão aqui, das mais compatíveis para as menos.
            </p>
            <Button size="md" variant="secondary" onClick={() => (window.location.href = `/vagas/editar/${jobId}`)}>
              Revisar a descrição da vaga
            </Button>
          </div>
        )}

        {!loading && data && data.total > 0 && (
          <section className="space-y-4" aria-label="Lista de candidatos">
            <div role="group" aria-label="Filtrar por compatibilidade" className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold text-slate-700">Mostrar:</span>
              {FILTERS.map(f => (
                <Button key={f.value} size="md" aria-pressed={minPercent === f.value} variant={minPercent === f.value ? 'primary' : 'secondary'}
                  onClick={() => setMinPercent(f.value)}>
                  {f.label}
                </Button>
              ))}
              <Button size="md" aria-pressed={onlyApplied} variant={onlyApplied ? 'primary' : 'secondary'}
                onClick={() => setOnlyApplied(v => !v)}>
                Só quem se candidatou
              </Button>
            </div>
            {/* CS-1081: two groups, each from the most compatible to the least */}
            {applied.length > 0 && (
              <section aria-labelledby="grupo-candidataram" className="space-y-4" data-testid="group-applied">
                <h2 id="grupo-candidataram" className="pt-2 text-xl font-bold text-slate-900">
                  Quem se candidatou ({applied.length})
                </h2>
                {applied.map(c => (
                  <CandidateMatchCard key={c.profile_id} candidate={c} jobTitle={jobTitle} position={rank.get(c.profile_id) ?? 0} jobId={jobId} />
                ))}
              </section>
            )}
            {suggested.length > 0 && (
              <section aria-labelledby="grupo-sugeridos" className="space-y-4" data-testid="group-suggested">
                <h2 id="grupo-sugeridos" className="pt-2 text-xl font-bold text-slate-900">
                  Sugeridos pelo sistema ({suggested.length})
                </h2>
                <p className="-mt-2 text-base text-slate-600">Pessoas com perfil parecido com a vaga que ainda não se candidataram.</p>
                {suggested.map(c => (
                  <CandidateMatchCard key={c.profile_id} candidate={c} jobTitle={jobTitle} position={rank.get(c.profile_id) ?? 0} jobId={jobId} />
                ))}
              </section>
            )}
            {visible.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-3">
                <p className="text-lg font-bold text-slate-900">
                  {onlyApplied ? 'Ninguém se candidatou com esse filtro' : `Nenhum candidato com ${minPercent}% ou mais`}
                </p>
                <Button size="md" variant="secondary" onClick={() => { setMinPercent(0); setOnlyApplied(false) }}>Mostrar todos</Button>
              </div>
            )}
          </section>
        )}
      </div>
    </RecruiterPageTemplate>
  )
}
