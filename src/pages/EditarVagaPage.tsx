import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { ConfirmModal } from '../components/molecules/ConfirmModal'
import { JobStatusActions } from '../components/molecules/JobStatusActions'
import { JobStatusBadge } from '../components/molecules/JobStatusBadge'
import { JobForm } from '../components/organisms/JobForm'
import { RecruiterPageTemplate } from '../components/templates/RecruiterPageTemplate'
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard'
import { companyJobsApi, CompanyApiError } from '../services/companyJobsApi'
import type { CompanyJob, JobInput, JobStatus } from '../types/companyJob'
import type { JobStatusAction } from '../utils/jobStatus'
import { applicantsLabel, formatJobDate } from '../utils/jobLabels'
import { clearJobDraft } from '../utils/jobSteps'
import { jobToForm } from '../utils/jobValidation'

/** Reads the job id from /vagas/editar/:id. */
function jobIdFromPath(path: string): string {
  return decodeURIComponent(path.split('/vagas/editar/')[1]?.split('/')[0] ?? '')
}

export default function EditarVagaPage() {
  const jobId = jobIdFromPath(window.location.pathname)
  const [job, setJob] = useState<CompanyJob | null>(null)
  const [companyName, setCompanyName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<{ message: string; status: number } | null>(null)
  const [dirty, setDirty] = useState(false)
  // Status changes apply at once (PATCH) and are kept apart from the form values
  const [status, setStatus] = useState<JobStatus>('open')
  const [statusMsg, setStatusMsg] = useState<{ tone: 'ok' | 'erro'; text: string } | null>(null)
  const draftKey = `conecta.vaga.rascunho.${jobId}`
  const guard = useUnsavedChangesGuard(dirty, () => clearJobDraft(draftKey))

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [{ job, owned }, company] = await Promise.all([
        companyJobsApi.getJob(jobId),
        companyJobsApi.getCompany().catch(() => null)
      ])
      if (!owned) {
        setError({ message: 'Esta vaga pertence a outra empresa. Só quem publicou pode editá-la.', status: 403 })
        return
      }
      setJob(job)
      setStatus(job.status)
      setCompanyName(company?.company_name ?? '')
    } catch (err) {
      const status = err instanceof CompanyApiError ? err.status : 0
      setError({ message: err instanceof Error ? err.message : 'Não conseguimos carregar esta vaga.', status })
    } finally {
      setLoading(false)
    }
  }, [jobId])

  useEffect(() => {
    void load()
  }, [load])

  const initial = useMemo(() => (job ? jobToForm(job) : null), [job])

  const changeStatus = async (to: JobStatus, action: JobStatusAction) => {
    setStatusMsg(null)
    try {
      const res = await companyJobsApi.setJobStatus(jobId, to)
      setStatus(res.status)
      setStatusMsg({ tone: 'ok', text: action.done })
    } catch (err) {
      const fieldMsg = err instanceof CompanyApiError ? err.fields.find(f => f.field === 'status')?.message : ''
      setStatusMsg({ tone: 'erro', text: fieldMsg || (err instanceof Error ? err.message : 'Não conseguimos mudar a situação da vaga.') })
    }
  }

  const submit = async (input: JobInput) => {
    await companyJobsApi.updateJob(jobId, { ...input, status })
    guard.leave(`/minhas-vagas?salva=${encodeURIComponent(jobId)}`)
  }

  const candidatesHref = `/vagas/${encodeURIComponent(jobId)}/candidatos`

  return (
    <RecruiterPageTemplate current="" onNavigate={guard.navigate} width="wide">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <a href="/minhas-vagas" onClick={e => { e.preventDefault(); guard.navigate('/minhas-vagas') }}
            className="text-lg font-semibold text-primary hover:underline focus:outline-none focus:ring-4 focus:ring-primary/30 rounded">
            ← Minhas vagas
          </a>
          <h1 className="mt-2 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 break-words">
            {job ? `Editar: ${job.title}` : 'Editar vaga'}
          </h1>
          {job && (
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg text-slate-600">
              <JobStatusBadge status={status} />
              {job.created_at && <span>Publicada em {formatJobDate(job.created_at)}</span>}
              <span>{applicantsLabel(job.applicants_count)}</span>
            </p>
          )}
        </div>
        {job && (
          <Button size="md" variant="secondary" onClick={() => guard.navigate(candidatesHref)} className="w-full md:w-auto">
            Ver candidatos
          </Button>
        )}
      </div>

      {job && !error && (
        <section aria-labelledby="job-status-title" className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 md:p-5 shadow-sm" data-testid="job-status-panel">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <h2 id="job-status-title" className="text-base font-bold text-slate-900">Situação da vaga</h2>
              <p className="mt-1 text-base text-slate-700">
                {status === 'open' && 'Aberta: aparece para os candidatos e recebe candidaturas.'}
                {status === 'paused' && 'Pausada: não aparece nas buscas e não recebe candidaturas. Quem já se candidatou continua na lista.'}
                {status === 'closed' && 'Encerrada: não recebe mais candidaturas. Quem se candidatou vê a vaga como encerrada.'}
              </p>
            </div>
            <JobStatusActions status={status} jobTitle={job.title} onChange={changeStatus} />
          </div>
          {statusMsg && (
            <p role={statusMsg.tone === 'erro' ? 'alert' : 'status'}
              className={`mt-3 rounded-xl border px-3 py-2 text-base font-semibold ${statusMsg.tone === 'erro' ? 'border-red-300 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
              {statusMsg.text}
            </p>
          )}
        </section>
      )}

      {loading && (
        <div className="flex items-center gap-3 py-16 justify-center text-base text-slate-700"><Spinner /> Carregando vaga…</div>
      )}

      {!loading && error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 space-y-3">
          <p className="text-base font-semibold text-red-800">{error.message}</p>
          <div className="flex flex-wrap gap-3">
            {error.status !== 403 && error.status !== 404 && (
              <Button size="md" variant="primary" onClick={() => void load()}>Tentar novamente</Button>
            )}
            <Button size="md" variant="secondary" onClick={() => (window.location.href = '/minhas-vagas')}>Ver minhas vagas</Button>
          </div>
        </div>
      )}

      {!loading && !error && initial && (
        <JobForm
          initial={initial}
          companyName={companyName}
          submitLabel="Salvar alterações"
          onSubmit={submit}
          onCancel={() => guard.navigate('/minhas-vagas')}
          onDirtyChange={setDirty}
          startAtReview
          draftKey={draftKey}
          draftBase={job?.updated_at ?? ''}
          showStatus={false}
        />
      )}
      <ConfirmModal {...guard.modal} />
    </RecruiterPageTemplate>
  )
}
