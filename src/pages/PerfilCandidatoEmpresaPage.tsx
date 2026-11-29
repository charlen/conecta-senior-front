import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Avatar } from '../components/atoms/Avatar'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { CompatBadge } from '../components/molecules/CompatBadge'
import { ProfileField, inputClass } from '../components/molecules/ProfileField'
import { RecruiterPageTemplate } from '../components/templates/RecruiterPageTemplate'
import { candidateSearchApi, CandidateSearchError } from '../services/candidateSearchApi'
import { companyJobsApi } from '../services/companyJobsApi'
import type { CompanyCandidateProfile, Interest } from '../types/candidateSearch'
import type { CompanyJob } from '../types/companyJob'
import { mailtoHref, telHref, whatsappHref } from '../utils/contact'
import { LAST_SEARCH_KEY, shortDate } from '../utils/interest'
import { jobTypeLabel, modalityLabel } from '../utils/jobLabels'

const MESSAGE_MAX = 500

/** Reads the profile id from /empresa/candidatos/:id. */
function profileIdFromPath(path: string): string {
  return decodeURIComponent(path.split('/')[3] ?? '')
}

/** Where "Voltar" goes: the job candidates list (?vaga=) or the last search. */
function backLink(jobId: string): { href: string; label: string } {
  if (jobId) return { href: `/vagas/${encodeURIComponent(jobId)}/candidatos`, label: '← Candidatos da vaga' }
  let href = '/empresa/buscar'
  try {
    href = sessionStorage.getItem(LAST_SEARCH_KEY) || href
  } catch {
    /* storage blocked */
  }
  return { href, label: '← Voltar para a busca' }
}

const linkBase =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-base font-semibold rounded-xl min-h-[44px] shadow-sm transition-all focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-3">
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      {children}
    </section>
  )
}

function ContactBlock({ p }: { p: CompanyCandidateProfile }) {
  const c = p.contact
  if (!c) return null
  const name = p.full_name || 'o candidato'
  const greeting = `Olá, ${name.split(' ')[0]}! Aqui é da empresa que demonstrou interesse no seu perfil pelo Conecta Sênior.`
  const whats = whatsappHref(c.phone, greeting)
  const tel = telHref(c.phone)
  const mail = mailtoHref(c.email, 'Contato pelo Conecta Sênior')
  return (
    <div className="space-y-3" data-testid="contact-block">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {whats && (
          <a href={whats} target="_blank" rel="noopener noreferrer" className={`${linkBase} bg-[#15803d] text-white hover:brightness-95`}
            aria-label={`Conversar com ${name} pelo WhatsApp`}>WhatsApp</a>
        )}
        {tel && (
          <a href={tel} className={`${linkBase} bg-white border border-slate-300 text-slate-800 hover:bg-slate-50`}
            aria-label={`Ligar para ${name}: ${c.phone}`}>Ligar {c.phone}</a>
        )}
        {mail && (
          <a href={mail} className={`${linkBase} bg-[#2563eb] text-white hover:brightness-95`}
            aria-label={`Enviar e-mail para ${name}: ${c.email}`}>E-mail</a>
        )}
        {c.linkedin && (
          <a href={c.linkedin.startsWith('http') ? c.linkedin : `https://${c.linkedin}`} target="_blank" rel="noopener noreferrer"
            className={`${linkBase} bg-white border border-slate-300 text-slate-800 hover:bg-slate-50`}>LinkedIn</a>
        )}
      </div>
      {c.email && <p className="text-sm text-slate-600 break-all">{c.email}</p>}
      {!whats && !tel && !mail && <p className="text-base text-slate-600">Esta pessoa ainda não informou um contato.</p>}
    </div>
  )
}

function InterestStatus({ interest }: { interest: Interest }) {
  const job = interest.job?.title ? ` para a vaga “${interest.job.title}”` : ''
  if (interest.status === 'accepted') {
    return (
      <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3">
        <p className="text-base font-bold text-emerald-900">A pessoa aceitou seu interesse{job}</p>
        <p className="text-sm text-emerald-900">Respondeu em {shortDate(interest.responded_at)}. Os dados de contato estão liberados abaixo.</p>
      </div>
    )
  }
  if (interest.status === 'declined') {
    return (
      <div role="status" className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3">
        <p className="text-base font-bold text-slate-900">A pessoa preferiu não seguir agora</p>
        <p className="text-sm text-slate-700">Respondeu em {shortDate(interest.responded_at)}. Respeitamos a decisão e o contato continua protegido.</p>
      </div>
    )
  }
  return (
    <div role="status" className="rounded-xl border border-blue-300 bg-blue-50 px-4 py-3">
      <p className="text-base font-bold text-blue-900">Interesse enviado{job}</p>
      <p className="text-sm text-blue-900">Em {shortDate(interest.created_at)}. Avisamos a pessoa; quando ela aceitar, o contato aparece aqui.</p>
      {interest.message && <p className="mt-2 text-sm text-blue-900">Sua mensagem: “{interest.message}”</p>}
    </div>
  )
}

function InterestForm({ profileId, defaultJobId, onSent, onCancel }: {
  profileId: string
  defaultJobId: string
  onSent: (i: Interest) => void
  onCancel: () => void
}) {
  const [jobs, setJobs] = useState<CompanyJob[] | null>(null)
  const [jobId, setJobId] = useState(defaultJobId)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<{ message: string; code: string } | null>(null)

  useEffect(() => {
    companyJobsApi.listMyJobs().then(list => setJobs(list.filter(j => j.status === 'open'))).catch(() => setJobs([]))
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (message.length > MESSAGE_MAX) return
    setSending(true)
    setError(null)
    try {
      onSent(await candidateSearchApi.sendInterest(profileId, { job_id: jobId || undefined, message }))
    } catch (err) {
      if (err instanceof CandidateSearchError && err.code === 'interest_exists' && err.body.interest) {
        onSent(err.body.interest as Interest)
        return
      }
      setError({ message: err instanceof Error ? err.message : 'Não conseguimos registrar seu interesse.', code: err instanceof CandidateSearchError ? err.code : '' })
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4" aria-label="Demonstrar interesse" data-testid="interest-form">
      <ProfileField id="interesse-vaga" label="Para qual vaga?" size="md" hint="Opcional. A pessoa verá o nome da vaga junto com o seu interesse.">
        {a => (
          <select {...a} value={jobId} onChange={e => setJobId(e.target.value)} disabled={jobs === null} className={inputClass(undefined, 'md')}>
            <option value="">{jobs === null ? 'Carregando vagas…' : 'Sem vaga específica'}</option>
            {(jobs ?? []).map(j => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
        )}
      </ProfileField>
      <ProfileField id="interesse-mensagem" label="Mensagem curta" size="md"
        hint="Opcional. Conte em poucas palavras por que gostou do perfil."
        error={message.length > MESSAGE_MAX ? `A mensagem pode ter no máximo ${MESSAGE_MAX} caracteres.` : undefined}>
        {a => (
          <textarea {...a} rows={3} value={message} onChange={e => setMessage(e.target.value)}
            className={`${inputClass(message.length > MESSAGE_MAX ? 'x' : undefined, 'md')} min-h-[96px]`} />
        )}
      </ProfileField>
      <p className="text-sm text-slate-600" aria-live="polite">{message.length} de {MESSAGE_MAX} caracteres</p>
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {error.message}
          {error.code === 'company_required' && (
            <a href="/minha-empresa" className="ml-1 underline">Cadastrar dados da empresa</a>
          )}
        </div>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" size="md" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" size="md" variant="primary" disabled={sending || message.length > MESSAGE_MAX}>
          {sending ? 'Enviando…' : 'Enviar interesse'}
        </Button>
      </div>
    </form>
  )
}

export default function PerfilCandidatoEmpresaPage() {
  const profileId = profileIdFromPath(window.location.pathname)
  const jobId = new URLSearchParams(window.location.search).get('vaga') ?? ''
  const back = backLink(jobId)
  const [data, setData] = useState<CompanyCandidateProfile | null>(null)
  const [error, setError] = useState<{ message: string; status: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [justSent, setJustSent] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await candidateSearchApi.getProfile(profileId, jobId || undefined))
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Não conseguimos carregar este perfil agora.',
        status: err instanceof CandidateSearchError ? err.status : 0
      })
    } finally {
      setLoading(false)
    }
  }, [profileId, jobId])

  useEffect(() => {
    void load()
  }, [load])

  const onSent = (interest: Interest) => {
    setFormOpen(false)
    setJustSent(true)
    setData(prev => (prev ? { ...prev, interest } : prev))
  }

  const p = data
  const name = p?.full_name || 'Candidato sem nome'
  const location = p ? [p.city, p.state].filter(Boolean).join(' / ') : ''
  const prefs = p
    ? [modalityLabel(p.preferences.modality), jobTypeLabel(p.preferences.job_type), p.preferences.availability].filter(Boolean)
    : []

  return (
    <RecruiterPageTemplate current={jobId ? '/minhas-vagas' : '/empresa/buscar'}>
      <div className="space-y-6">
        <a href={back.href} className="text-sm font-semibold text-primary hover:underline focus:outline-none focus:ring-4 focus:ring-primary/30 rounded">
          {back.label}
        </a>

        {loading && (
          <div className="flex items-center justify-center gap-3 py-16 text-base text-slate-700" role="status">
            <Spinner /> Carregando o perfil…
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h1 className="text-2xl font-extrabold text-slate-900">Perfil do candidato</h1>
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-base font-bold text-red-900">
                {error.status === 404 ? 'Perfil não encontrado' : error.status === 403 ? 'Acesso não permitido' : 'Algo deu errado'}
              </p>
              <p className="mt-0.5 text-sm text-red-800">{error.message}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              {error.status === 401 ? (
                <Button size="md" variant="primary" onClick={() => (window.location.href = '/entrar')}>Entrar novamente</Button>
              ) : error.status !== 403 && error.status !== 404 ? (
                <Button size="md" variant="primary" onClick={() => void load()}>Tentar novamente</Button>
              ) : null}
              <Button size="md" variant="secondary" onClick={() => (window.location.href = '/empresa/buscar')}>Buscar candidatos</Button>
            </div>
          </div>
        )}

        {!loading && p && (
          <>
            <header className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="flex items-center gap-4">
                  <Avatar src={p.contact?.photo_url || null} name={name} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-primary">Perfil do candidato</p>
                    <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 break-words">{name}</h1>
                    {p.headline && <p className="text-base text-slate-700">{p.headline}</p>}
                    {location && <p className="text-sm text-slate-600">{location}</p>}
                  </div>
                </div>
                {p.match && <CompatBadge percent={p.match.percent} context={`com a vaga ${p.match.job_title}`} />}
              </div>
              {p.match && <p className="mt-3 text-sm text-slate-600">Compatibilidade com a vaga “{p.match.job_title}”.</p>}
              {p.applied_jobs.length > 0 && (
                <p className="mt-3 inline-flex flex-wrap items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-0.5 text-sm font-semibold text-emerald-900">
                  <span aria-hidden="true">✓</span>
                  Candidatou-se a {p.applied_jobs.map(j => `“${j.title}” em ${shortDate(j.applied_at)}`).join(', ')}
                </p>
              )}
            </header>

            <Section title="Contato">
              {p.contact_released ? (
                <ContactBlock p={p} />
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3" data-testid="contact-protected">
                  <p className="text-base font-bold text-slate-900">Contato protegido</p>
                  <p className="text-sm text-slate-700">
                    E-mail, telefone e foto aparecem aqui quando a pessoa aceitar o seu interesse.
                  </p>
                </div>
              )}
              {p.interest && <InterestStatus interest={p.interest} />}
              {justSent && p.interest?.status === 'pending' && (
                <p role="status" className="text-base font-semibold text-emerald-800">Pronto! Seu interesse foi registrado.</p>
              )}
              {!p.interest && !p.contact_released && !formOpen && (
                <div className="space-y-2">
                  <Button size="md" variant="primary" onClick={() => setFormOpen(true)}>Demonstrar interesse</Button>
                  <p className="text-sm text-slate-600">A pessoa recebe um aviso e decide se quer liberar o contato para sua empresa.</p>
                </div>
              )}
              {!p.interest && p.contact_released && !formOpen && (
                <Button size="md" variant="secondary" onClick={() => setFormOpen(true)}>Registrar interesse mesmo assim</Button>
              )}
              {formOpen && (
                <InterestForm profileId={p.profile_id} defaultJobId={jobId} onSent={onSent} onCancel={() => setFormOpen(false)} />
              )}
            </Section>

            {p.summary && (
              <Section title="Resumo">
                <p className="text-base text-slate-700 leading-relaxed whitespace-pre-line">{p.summary}</p>
              </Section>
            )}

            {p.experiences.length > 0 && (
              <Section title="Experiências">
                <ul className="space-y-4">
                  {p.experiences.map((e, i) => (
                    <li key={`${e.role}-${e.company}-${i}`} className="border-l-4 border-primary/30 pl-3 space-y-1">
                      <p className="text-base font-semibold text-slate-900">{[e.role, e.company].filter(Boolean).join(' · ')}</p>
                      {e.period && <p className="text-sm text-slate-600">{e.period}</p>}
                      {e.description && <p className="text-base text-slate-700 whitespace-pre-line">{e.description}</p>}
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {p.education.length > 0 && (
              <Section title="Formação">
                <ul className="space-y-2">
                  {p.education.map((e, i) => (
                    <li key={`${e.course}-${i}`}>
                      <p className="text-base font-semibold text-slate-900">{e.course}</p>
                      <p className="text-sm text-slate-600">{[e.institution, e.end_year].filter(Boolean).join(' · ')}</p>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {p.skills.length > 0 && (
              <Section title="Habilidades">
                <ul className="flex flex-wrap gap-2">
                  {p.skills.map(s => <li key={s} className="px-3 py-1 rounded-full bg-slate-100 text-sm text-slate-800">{s}</li>)}
                </ul>
              </Section>
            )}

            {(prefs.length > 0 || p.preferences.locations.length > 0) && (
              <Section title="O que a pessoa procura">
                {prefs.length > 0 && <p className="text-base text-slate-700">{prefs.join(' · ')}</p>}
                {p.preferences.locations.length > 0 && (
                  <p className="text-base text-slate-700">Cidades de interesse: {p.preferences.locations.join(', ')}</p>
                )}
              </Section>
            )}
          </>
        )}
      </div>
    </RecruiterPageTemplate>
  )
}
