import { useState, useEffect } from 'react'
import { useFocusOnShow } from '../hooks/useFocusOnShow'
import { Button } from '../components/atoms/Button'
import { Input } from '../components/atoms/Input'
import { Heading } from '../components/atoms/Heading'
import { CandidateHeader } from '../components/organisms/CandidateHeader'
import { ConfirmModal } from '../components/molecules/ConfirmModal'
import { JobCard } from '../components/molecules/JobCard'
import { Avatar } from '../components/atoms/Avatar'
import { Spinner } from '../components/atoms/Spinner'
import { useAuth } from '../contexts/AuthContext'
import { jobsApi, ApplyError } from '../services/jobsApi'
import { Alerta } from '../components/molecules/Alerta'
import { AiResumeCta } from '../components/molecules/AiResumeCta'
import { useFeatures } from '../hooks/useFeatures'
import { InteressesAviso } from '../components/molecules/InteressesAviso'
import type { Profile } from '../types/profile'
import type { MatchedJob } from '../types/job'

export function HomePage() {
  const [query, setQuery] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [jobs, setJobs] = useState<MatchedJob[]>([])
  const [matchingAvailable, setMatchingAvailable] = useState(true)
  const [jobsLoading, setJobsLoading] = useState(true)
  const [jobsError, setJobsError] = useState<string | null>(null)
  /** Bumped by "Tentar de novo" to load the jobs again. */
  const [jobsLoadKey, setJobsLoadKey] = useState(0)
  const { token, role } = useAuth()
  const { assistente_ia } = useFeatures() // CS-1019: sem links da IA quando desligada
  const [pendingApply, setPendingApply] = useState<{ job: MatchedJob; action: 'apply' | 'withdraw' } | null>(null)
  const [busyJobId, setBusyJobId] = useState<string | null>(null)
  const [applyFeedback, setApplyFeedback] = useState<{ tone: 'sucesso' | 'erro'; text: string; completeProfile?: boolean } | null>(null)
  const feedbackRef = useFocusOnShow<HTMLDivElement>(applyFeedback)

  const confirmApply = async () => {
    if (!pendingApply) return
    const { job, action } = pendingApply
    setPendingApply(null)
    setBusyJobId(job.id)
    setApplyFeedback(null)
    try {
      if (action === 'apply') await jobsApi.apply(job.id)
      else await jobsApi.withdraw(job.id)
      setJobs(prev => prev.map(j => (j.id === job.id ? { ...j, applied: action === 'apply' } : j)))
      setApplyFeedback({
        tone: 'sucesso',
        text: action === 'apply'
          ? `Pronto! Sua candidatura para "${job.title}" foi enviada. A empresa já pode ver seu perfil.`
          : `Sua candidatura para "${job.title}" foi cancelada.`
      })
    } catch (err) {
      const e = err as ApplyError
      setApplyFeedback({ tone: 'erro', text: e.message, completeProfile: e.incompleteProfile })
    } finally {
      setBusyJobId(null)
    }
  }

  useEffect(() => {
    if (!token) return
    fetch(`${import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'}/profiles/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(data => {
        setProfile(data)
        if (!data || !data.name) {
          const alreadyRedirected = sessionStorage.getItem('profile_redirected')
          if (!alreadyRedirected && window.location.pathname !== '/comecar/metodo') {
            sessionStorage.setItem('profile_redirected', '1')
            window.location.href = '/comecar/metodo'
          }
        } else {
          sessionStorage.removeItem('profile_redirected')
        }
      })
      .catch(() => {})
  }, [token])

  useEffect(() => {
    if (!token) return
    let active = true
    setJobsLoading(true)
    setJobsError(null)
    jobsApi
      .matchMine()
      .then(data => {
        if (!active) return
        setJobs(data.jobs)
        setMatchingAvailable(data.matching_available)
      })
      .catch((err: Error) => {
        if (active) setJobsError(err.message)
      })
      .finally(() => {
        if (active) setJobsLoading(false)
      })
    return () => {
      active = false
    }
  }, [token, jobsLoadKey])

  // Links such as /vagas#job-<id> (from "Melhorar meu currículo") land on the job once the list loads
  useEffect(() => {
    if (jobsLoading || !window.location.hash.startsWith('#job-')) return
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ block: 'start' })
  }, [jobsLoading])

  const normalizedQuery = query.trim().toLowerCase()
  const visibleJobs = jobs.filter(
    j =>
      !normalizedQuery ||
      j.title?.toLowerCase().includes(normalizedQuery) ||
      j.company?.toLowerCase().includes(normalizedQuery)
  )

  return (
    <div className="min-h-screen bg-slate-50">
      <CandidateHeader current="/vagas" />

      <main className="max-w-7xl mx-auto px-6 py-10 grid md:grid-cols-3 gap-8">
        <h1 className="sr-only">Vagas sugeridas para você</h1>
        <aside id="perfil" className="md:col-span-1 space-y-6">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
            <div className="flex flex-col items-center gap-4">
              <Avatar src={profile?.photo_url || null} name={profile?.name || ''} size="lg" />
            </div>
            <div className="mt-6 space-y-4">
              <div className="text-center">
                <p className="text-lg text-slate-600 uppercase tracking-wide">Olá</p>
                <h2 className="text-2xl font-bold mt-1">{profile?.name || 'Usuário'}</h2>
                <p className="text-lg text-slate-600 mt-1 break-all">{profile?.email || ''}</p>
                {profile?.bio && (
                  <p className="text-slate-700 mt-3 text-lg leading-relaxed">{profile.bio}</p>
                )}
              </div>
              <Button variant="primary" className="w-full" onClick={() => window.location.href = '/meu-perfil'}>Atualizar perfil profissional</Button>
            </div>
          </div>
          {role !== 'company' && <AiResumeCta layout="compact" />}
        </aside>

        <section className="md:col-span-2 space-y-6">
          {role !== 'company' && <InteressesAviso />}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
            <Heading className="text-2xl mb-4">Buscar vagas</Heading>
            <div className="flex flex-col sm:flex-row gap-3">
              <Input aria-label="Buscar vagas por cargo, empresa ou palavra-chave" placeholder="Cargo, empresa ou palavra-chave" value={query} onChange={e => setQuery(e.target.value)} className="flex-1" />
              <Button variant="primary">Buscar</Button>
            </div>
          </div>

          {!jobsLoading && !jobsError && !matchingAvailable && (
            <div role="status" className="bg-amber-50 border-2 border-amber-600 rounded-3xl p-6 md:p-8">
              <h2 className="text-2xl font-bold text-amber-950">Quer saber quais vagas combinam com você?</h2>
              <p className="text-xl text-amber-950 mt-2 leading-relaxed">
                Complete seu perfil profissional e mostraremos o quanto cada vaga é compatível com a sua experiência.
              </p>
              <Button variant="primary" className="mt-5 w-full md:w-auto" onClick={() => (window.location.href = '/meu-perfil')}>
                Completar meu perfil
              </Button>
            </div>
          )}

          {matchingAvailable && jobs.length > 0 && (
            <p className="text-xl text-slate-700">Vagas ordenadas da mais compatível para a menos compatível com o seu perfil.</p>
          )}

          <div className="space-y-4" aria-busy={jobsLoading}>
            {jobsLoading && (
              <p className="flex items-center gap-4 text-xl text-slate-700">
                <Spinner /> Carregando vagas…
              </p>
            )}
            {jobsError && (
              <div role="alert" className="rounded-3xl border-2 border-red-700 bg-red-50 p-6 space-y-4">
                <p className="text-xl text-red-900">{jobsError}</p>
                <Button variant="primary" className="w-full md:w-auto" onClick={() => setJobsLoadKey(k => k + 1)}>Tentar de novo</Button>
              </div>
            )}
            {!jobsLoading && !jobsError && visibleJobs.length === 0 && (
              <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 space-y-2">
                <p className="text-xl text-slate-700">
                  {jobs.length === 0 ? 'Nenhuma vaga aberta no momento. Volte em breve!' : 'Nenhuma vaga encontrada para essa busca.'}
                </p>
                {jobs.length > 0 && (
                  <Button variant="secondary" className="w-full md:w-auto" onClick={() => setQuery('')}>Ver todas as vagas</Button>
                )}
              </div>
            )}
            {applyFeedback && (
              <div ref={feedbackRef} tabIndex={-1} className="focus:outline-none">
                <Alerta live tipo={applyFeedback.tone}>
                  {applyFeedback.text}
                  {applyFeedback.completeProfile && (
                    <Button variant="primary" className="mt-4 w-full md:w-auto" onClick={() => (window.location.href = '/meu-perfil')}>
                      Completar meu perfil
                    </Button>
                  )}
                </Alerta>
              </div>
            )}
            {visibleJobs.map(j => (
              <JobCard
                key={j.id}
                job={j}
                busy={busyJobId === j.id}
                prepareHref={role !== 'company' && assistente_ia ? `/vagas/${encodeURIComponent(j.id)}/preparar` : undefined}
                highlightLink={role !== 'company' && assistente_ia}
                onApply={job => setPendingApply({ job, action: 'apply' })}
                onWithdraw={job => setPendingApply({ job, action: 'withdraw' })}
              />
            ))}
          </div>
        </section>
      </main>
      <ConfirmModal
        open={pendingApply !== null}
        tone={pendingApply?.action === 'withdraw' ? 'danger' : 'default'}
        title={pendingApply?.action === 'withdraw' ? 'Desistir desta candidatura?' : 'Candidatar-se a esta vaga?'}
        message={
          pendingApply?.action === 'withdraw'
            ? `A empresa deixará de ver você como candidato para "${pendingApply.job.title}".`
            : `${pendingApply?.job.company || 'A empresa'} vai ver seu perfil, com seu nome, telefone e e-mail, para entrar em contato sobre "${pendingApply?.job.title ?? ''}".`
        }
        confirmLabel={pendingApply?.action === 'withdraw' ? 'Sim, desistir' : 'Sim, quero me candidatar'}
        cancelLabel={pendingApply?.action === 'withdraw' ? 'Não, manter' : 'Agora não'}
        onConfirm={confirmApply}
        onCancel={() => setPendingApply(null)}
      />
    </div>
  )
}
