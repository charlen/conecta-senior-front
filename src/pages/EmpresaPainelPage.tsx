import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Avatar } from '../components/atoms/Avatar'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { RecruiterPageTemplate } from '../components/templates/RecruiterPageTemplate'
import { companyJobsApi } from '../services/companyJobsApi'
import type { CompanyDashboard, DashboardPerson } from '../types/companyJob'
import { applicantsLabel, formatJobDate, modalityLabel } from '../utils/jobLabels'

const candidatesHref = (jobId: string) => `/vagas/${encodeURIComponent(jobId)}/candidatos`
/** Candidate profile page (CS-767, made by the candidate-search work); `vaga` gives the context job. */
const profileHref = (p: DashboardPerson) =>
  `/empresa/candidatos/${encodeURIComponent(p.profile_id)}${p.job_id ? `?vaga=${encodeURIComponent(p.job_id)}` : ''}`

const linkBtn =
  'inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-xl px-4 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-primary/30'
const primaryLink = `${linkBtn} bg-primary text-white hover:brightness-95`
const secondaryLink = `${linkBtn} border border-slate-300 bg-white text-slate-800 hover:bg-slate-50`

function place(p: { city: string; state: string }) {
  return [p.city, p.state].filter(Boolean).join(' - ')
}

function Section({ id, title, action, children }: { id: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 md:px-5">
        <h2 id={id} className="text-lg font-bold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-base text-slate-600">{children}</p>
}

function PersonLine({ p, children }: { p: DashboardPerson; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <div className="shrink-0 [&>*]:h-12 [&>*]:w-12 [&>*]:text-lg [&>*]:border-2">
        <Avatar src={p.photo_url || null} name={p.full_name} size="md" />
      </div>
      <div className="min-w-0">
        <p className="text-base font-bold text-slate-900 break-words">{p.full_name || 'Candidato'}</p>
        {p.headline && <p className="text-base text-slate-700 break-words">{p.headline}</p>}
        <p className="text-lg text-slate-600">{[place(p), children].filter(Boolean).map((x, i) => <span key={i}>{i > 0 && ' · '}{x}</span>)}</p>
      </div>
    </div>
  )
}

export default function EmpresaPainelPage() {
  const [data, setData] = useState<CompanyDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await companyJobsApi.getDashboard())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não conseguimos carregar o painel agora.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const name = data?.company?.company_name
  const inactive = (data?.jobs.paused ?? 0) + (data?.jobs.closed ?? 0)

  return (
    <RecruiterPageTemplate current="/empresa/painel">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="text-lg font-semibold text-slate-600">Painel da empresa</p>
          <h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 break-words" data-testid="panel-title">
            {name ? `Olá, ${name}` : 'Bem-vindo ao seu painel'}
          </h1>
          <p className="mt-1 text-base text-slate-700">Acompanhe suas vagas, as candidaturas novas e as pessoas que combinam com elas.</p>
        </div>
      </div>

      <nav aria-label="Atalhos" className="mt-5 grid gap-3 sm:grid-cols-3" data-testid="panel-shortcuts">
        <a href="/vagas/nova" className={`${primaryLink} min-h-[56px] text-lg`}>+ Publicar nova vaga</a>
        <a href="/empresa/buscar" className={`${secondaryLink} min-h-[56px] text-lg`}>Buscar candidatos</a>
        <a href="/minhas-vagas" className={`${secondaryLink} min-h-[56px] text-lg`}>Ver todas as vagas</a>
      </nav>

      {loading && (
        <div className="mt-8 flex items-center justify-center gap-3 py-16 text-base text-slate-700" role="status"><Spinner /> Carregando o painel…</div>
      )}

      {!loading && error && (
        <div role="alert" className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
          <p className="text-base font-semibold text-red-800">{error}</p>
          <Button size="md" variant="secondary" onClick={() => void load()}>Tentar novamente</Button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {!data.company && (
            <div role="status" className="mt-6 rounded-2xl border-2 border-amber-500 bg-amber-50 p-5">
              <p className="text-lg font-bold text-amber-950">Cadastre os dados da empresa</p>
              <p className="mt-1 text-base text-amber-950">Os candidatos veem o nome da empresa em cada vaga. Leva menos de um minuto.</p>
              <a href="/minha-empresa" className={`${primaryLink} mt-3`}>Cadastrar dados da empresa</a>
            </div>
          )}

          <dl className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="panel-stats">
            {[
              { label: 'Vagas abertas', value: data.jobs.open, hint: `de ${data.jobs.total} ${data.jobs.total === 1 ? 'vaga' : 'vagas'}` },
              { label: 'Candidaturas novas', value: data.applications.new, hint: 'nos últimos 7 dias' },
              { label: 'Total de candidaturas', value: data.applications.total, hint: 'em todas as vagas' },
              { label: 'Pausadas ou encerradas', value: inactive, hint: `${data.jobs.paused} pausada${data.jobs.paused === 1 ? '' : 's'} · ${data.jobs.closed} encerrada${data.jobs.closed === 1 ? '' : 's'}` }
            ].map(s => (
              <div key={s.label} className="min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3">
                <dt className="text-lg font-semibold text-slate-700">{s.label}</dt>
                <dd className="mt-0.5 text-3xl font-bold tabular-nums text-slate-900">{s.value}</dd>
                <dd className="text-lg text-slate-600">{s.hint}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
            <Section id="open-jobs-title" title="Vagas abertas"
              action={data.jobs.total > 0 ? <a href="/minhas-vagas" className="inline-flex min-h-[48px] items-center text-base font-semibold text-primary hover:underline focus:outline-none focus:ring-4 focus:ring-primary/30 rounded">Ver todas</a> : undefined}>
              {data.open_jobs.length === 0 ? (
                <div className="px-5 py-8 text-center" data-testid="panel-no-open-jobs">
                  <p className="text-base text-slate-700">
                    {data.jobs.total === 0 ? 'Você ainda não publicou vagas.' : 'Nenhuma vaga aberta agora. Reabra uma vaga em “Minhas vagas” ou publique outra.'}
                  </p>
                  <a href="/vagas/nova" className={`${primaryLink} mt-4`}>Publicar vaga</a>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100" data-testid="panel-open-jobs">
                  {data.open_jobs.map(j => (
                    <li key={j.id} className="flex flex-col gap-3 px-4 py-4 md:px-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-base font-bold text-slate-900 break-words">{j.title}</p>
                        <p className="text-lg text-slate-600">{[modalityLabel(j.modality), j.location, formatJobDate(j.created_at)].filter(Boolean).join(' · ')}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-base text-slate-800">
                          {applicantsLabel(j.applicants_count)}
                          {j.new_applicants > 0 && (
                            <span className="rounded-full border border-blue-300 bg-blue-50 px-2.5 py-0.5 text-lg font-semibold text-blue-900">
                              {j.new_applicants} {j.new_applicants === 1 ? 'nova' : 'novas'}
                            </span>
                          )}
                        </p>
                      </div>
                      <a href={candidatesHref(j.id)} className={secondaryLink} aria-label={`Ver candidatos de ${j.title}`}>Ver candidatos</a>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section id="recent-apps-title" title="Candidaturas recentes">
              {data.recent_applications.length === 0 ? (
                <Empty>Nenhuma candidatura ainda. Quando alguém se candidatar, aparece aqui.</Empty>
              ) : (
                <ul className="divide-y divide-slate-100" data-testid="panel-recent-applications">
                  {data.recent_applications.map(a => (
                    <li key={`${a.job_id}-${a.profile_id}`} className="flex flex-col gap-3 px-4 py-4 md:px-5 sm:flex-row sm:items-center sm:justify-between">
                      <PersonLine p={a}>
                        <>para <strong className="font-semibold text-slate-800">{a.job_title}</strong> em {formatJobDate(a.applied_at)}</>
                      </PersonLine>
                      <a href={candidatesHref(a.job_id)} className={`${secondaryLink} shrink-0`} aria-label={`Ver na vaga: candidatos de ${a.job_title}`}>Ver na vaga</a>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>

          <div className="mt-6">
            <Section id="suggested-title" title="Candidatos sugeridos para suas vagas"
              action={<a href="/empresa/buscar" className="inline-flex min-h-[48px] items-center text-base font-semibold text-primary hover:underline focus:outline-none focus:ring-4 focus:ring-primary/30 rounded">Buscar mais candidatos</a>}>
              <p className="px-4 pt-3 text-base text-slate-700 md:px-5">
                Pessoas que ainda não se candidataram, com a vaga aberta mais compatível com o perfil de cada uma.
              </p>
              {data.suggested_candidates.length === 0 ? (
                <Empty>
                  {data.jobs.open === 0
                    ? 'Abra uma vaga para receber sugestões de candidatos.'
                    : 'Ainda não há candidatos com boa compatibilidade. Novas sugestões aparecem conforme as pessoas completam o perfil.'}
                </Empty>
              ) : (
                <ul className="grid gap-3 p-4 md:grid-cols-2 md:p-5" data-testid="panel-suggested">
                  {data.suggested_candidates.map(s => (
                    <li key={s.profile_id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <PersonLine p={s} />
                        <p className="shrink-0 rounded-xl border-2 border-emerald-700 bg-emerald-50 px-2.5 py-1 text-center text-emerald-900">
                          <span className="block text-xl font-bold leading-none tabular-nums">{s.percent}%</span>
                          <span className="text-base font-semibold">compatível</span>
                        </p>
                      </div>
                      <p className="text-lg text-slate-700">Para a vaga <strong className="font-semibold text-slate-900">{s.job_title}</strong></p>
                      <a href={profileHref(s)} className={`${primaryLink} w-full`} aria-label={`Ver perfil de ${s.full_name || 'candidato'}`}>Ver perfil</a>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </>
      )}
    </RecruiterPageTemplate>
  )
}
