import { useCallback, useEffect, useState } from 'react'
import { useFocusOnShow } from '../hooks/useFocusOnShow'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { Alerta } from '../components/molecules/Alerta'
import { ConfirmModal } from '../components/molecules/ConfirmModal'
import { CandidateHeader } from '../components/organisms/CandidateHeader'
import { jobsApi } from '../services/jobsApi'
import { useFeatures } from '../hooks/useFeatures'
import type { MyApplication } from '../types/job'
import { APPLICATION_STATUS_TEXT, applicationJobState, appliedOn, type ApplicationJobState } from '../utils/applicationStatus'
import { modalityLabel, uniqueTags } from '../utils/jobLabels'

const STATE_TONE: Record<ApplicationJobState, { box: string; dot: string }> = {
  open: { box: 'bg-emerald-50 text-emerald-900 border-emerald-700', dot: 'bg-emerald-700' },
  paused: { box: 'bg-amber-50 text-amber-950 border-amber-600', dot: 'bg-amber-600' },
  closed: { box: 'bg-slate-100 text-slate-800 border-slate-500', dot: 'bg-slate-600' }
}

/** /minhas-candidaturas (CS-1070): vagas em que a pessoa se candidatou, situação da vaga e desistir. */
export default function MinhasCandidaturasPage() {
  const { assistente_ia } = useFeatures() // CS-1019: material por vaga some com a IA desligada
  const [apps, setApps] = useState<MyApplication[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [pending, setPending] = useState<MyApplication | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'sucesso' | 'erro'; text: string } | null>(null)
  const feedbackRef = useFocusOnShow<HTMLDivElement>(feedback)

  const load = useCallback(() => {
    setLoadError(null)
    setApps(null)
    jobsApi
      .myApplications()
      .then(setApps)
      .catch((err: Error) => setLoadError(err.message))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const withdraw = async () => {
    if (!pending) return
    const app = pending
    setPending(null)
    setBusyId(app.job_id)
    setFeedback(null)
    try {
      await jobsApi.withdraw(app.job_id)
      setApps(prev => (prev ?? []).filter(a => a.job_id !== app.job_id))
      setFeedback({ tone: 'sucesso', text: `Sua candidatura para "${app.title}" foi cancelada.` })
    } catch (err) {
      setFeedback({ tone: 'erro', text: (err as Error).message })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <CandidateHeader current="/minhas-candidaturas" />

      <main className="max-w-4xl mx-auto px-4 md:px-6 py-8 md:py-10 space-y-6">
        <header className="space-y-3">
          <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900">Minhas candidaturas</h1>
          <p className="text-xl md:text-2xl text-slate-700 leading-relaxed">
            Aqui estão as vagas em que você se candidatou, com a data e a situação de cada vaga.
          </p>
        </header>

        <div aria-live="polite">
          {feedback && <div ref={feedbackRef} tabIndex={-1} className="focus:outline-none"><Alerta tipo={feedback.tone}>{feedback.text}</Alerta></div>}
        </div>

        {loadError && (
          <div role="alert" className="rounded-3xl border-2 border-red-700 bg-red-50 p-6 space-y-4">
            <p className="text-xl text-red-900">{loadError}</p>
            <Button variant="primary" className="w-full md:w-auto" onClick={load}>Tentar de novo</Button>
          </div>
        )}

        {!loadError && apps === null && (
          <p className="flex items-center gap-4 text-xl text-slate-700">
            <Spinner /> Carregando suas candidaturas…
          </p>
        )}

        {apps?.length === 0 && (
          <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 md:p-8 space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">Você ainda não se candidatou a nenhuma vaga</h2>
            <p className="text-xl text-slate-700 leading-relaxed">
              Veja as vagas que mais combinam com o seu perfil e toque em "Candidatar-me" na que interessar.
            </p>
            <Button variant="primary" className="w-full md:w-auto" onClick={() => (window.location.href = '/vagas')}>
              Ver vagas sugeridas
            </Button>
          </div>
        )}

        {apps && apps.length > 0 && (
          <>
            <p className="text-xl text-slate-700">
              {apps.length === 1 ? '1 candidatura' : `${apps.length} candidaturas`}, da mais recente para a mais antiga.
            </p>
            <ul className="space-y-4">
              {apps.map(app => {
                const state = applicationJobState(app.job_status)
                const text = APPLICATION_STATUS_TEXT[state]
                const tone = STATE_TONE[state]
                const tags = uniqueTags([app.location, modalityLabel(app.modality)])
                const date = appliedOn(app.applied_at)
                return (
                  <li key={app.job_id}>
                    <article aria-labelledby={`cand-${app.job_id}`} className="rounded-3xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm space-y-4">
                      <p className={`w-fit inline-flex items-center gap-2 rounded-full border-2 px-4 py-1 text-lg font-bold ${tone.box}`}>
                        <span aria-hidden="true" className={`h-3 w-3 rounded-full ${tone.dot}`} />
                        {text.label}
                      </p>
                      <div>
                        <h2 id={`cand-${app.job_id}`} className="text-2xl font-bold text-slate-900 break-words">{app.title}</h2>
                        {app.company && <p className="text-xl text-slate-700 mt-1">{app.company}</p>}
                      </div>
                      {tags.length > 0 && (
                        <div className="flex flex-wrap gap-2 text-lg text-slate-800">
                          {tags.map(t => (
                            <span key={t} className="px-4 py-1 bg-slate-100 rounded-full">{t}</span>
                          ))}
                        </div>
                      )}
                      {date && <p className="text-xl text-slate-800">Você se candidatou em <strong>{date}</strong>.</p>}
                      <p className="text-xl text-slate-700 leading-relaxed">{text.detail}</p>
                      {assistente_ia && (
                        <a
                          href={`/vagas/${encodeURIComponent(app.job_id)}/preparar`}
                          className="inline-flex min-h-[56px] items-center text-xl font-semibold text-[#1d4ed8] underline underline-offset-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2563eb]/40 rounded"
                        >
                          Ver/editar currículo e carta enviados
                        </a>
                      )}
                      <Button
                        variant="secondary"
                        className="w-full md:w-auto"
                        disabled={busyId === app.job_id}
                        onClick={() => setPending(app)}
                      >
                        {busyId === app.job_id ? 'Cancelando…' : 'Desistir da candidatura'}
                      </Button>
                    </article>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </main>

      <ConfirmModal
        open={pending !== null}
        tone="danger"
        title="Desistir desta candidatura?"
        message={`A empresa deixará de ver você como candidato para "${pending?.title ?? ''}".`}
        confirmLabel="Sim, desistir"
        cancelLabel="Não, manter"
        onConfirm={withdraw}
        onCancel={() => setPending(null)}
      />
    </div>
  )
}
