import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '../atoms/Button'
import { Dropdown } from '../molecules/Dropdown'
import { JobCard } from '../molecules/JobCard'
import { ProfileField, inputClass } from '../molecules/ProfileField'
import { SkillsInput } from '../molecules/SkillsInput'
import { StepProgress } from '../molecules/StepProgress'
import { AgeBiasNotice } from './AgeBiasNotice'
import { CompanyApiError } from '../../services/companyJobsApi'
import type { JobField, JobInput, JobStatus, JobType } from '../../types/companyJob'
import type { MatchedJob } from '../../types/job'
import { JOB_TYPE_OPTIONS, MODALITY_OPTIONS, STATUS_OPTIONS, jobTypeLabel, modalityLabel } from '../../utils/jobLabels'
import {
  clearJobDraft,
  firstStepError,
  furthestReachable,
  jobSteps,
  loadJobDraft,
  saveJobDraft,
  stepFromSearch,
  stepOfField,
  STEP_FIELDS,
  validateStep,
  type JobStepKey
} from '../../utils/jobSteps'
import {
  firstErrorField,
  formToJobInput,
  JOB_FIELD_ORDER,
  JOB_LIMITS,
  serverFieldErrors,
  validateJob,
  type JobErrors,
  type JobFormValues
} from '../../utils/jobValidation'
import { formatSalaryRange, maskBRL } from '../../utils/money'

/** DOM id of each field, used for labels and to focus the first error */
export const jobFieldId = (f: JobField) => `job-${f.replace(/_/g, '-')}`

type JobFormProps = {
  initial: JobFormValues
  /** Company name shown in the preview */
  companyName?: string
  submitLabel: string
  /** Persists the job; throw CompanyApiError to show server errors */
  onSubmit: (input: JobInput) => Promise<void>
  onCancel: () => void
  onDirtyChange?: (dirty: boolean) => void
  /** Called on 409 `company_required` (the page then provides `companyStep`) */
  onCompanyRequired?: () => void
  /**
   * First step "Dados da empresa" (Nova vaga when the company has no profile yet).
   * `render(next)` draws the company form; call `next()` once it is saved.
   */
  companyStep?: { render: (next: () => void) => ReactNode; ready: boolean }
  /** Editar vaga: opens on the review step, with "Alterar" per section */
  startAtReview?: boolean
  /** sessionStorage key of the draft kept between steps and reloads */
  draftKey: string
  /** Version the draft belongs to (job `updated_at`); a draft of another version is ignored */
  draftBase?: string
  /** false hides the "Situação da vaga" field (Editar vaga changes status with its own buttons) */
  showStatus?: boolean
}

const STEP_INTRO: Record<JobStepKey, string> = {
  empresa: '',
  vaga: 'Comece pelo essencial: o nome da vaga e o que a pessoa vai fazer no dia a dia.',
  requisitos: 'Habilidades ajudam o candidato a se reconhecer na vaga e reforçam a compatibilidade.',
  condicoes: 'Onde e como a pessoa vai trabalhar, e quanto a vaga paga.',
  revisao: 'Confira como o candidato verá a vaga. Para mudar algo, use “Alterar”.'
}

function MoneyInput({ value, onChange, disabled, error, ...aria }: {
  id: string
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  error?: string
  'aria-invalid': boolean
  'aria-describedby'?: string
}) {
  return (
    <div className="relative">
      <span aria-hidden="true" className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base font-semibold ${disabled ? 'text-slate-400' : 'text-slate-600'}`}>
        R$
      </span>
      <input
        {...aria}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0,00"
        value={value}
        disabled={disabled}
        onChange={e => onChange(maskBRL(e.target.value))}
        className={`${inputClass(error, 'md')} pl-10 tabular-nums`}
      />
    </div>
  )
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])
  return matches
}

/** Writes `?etapa=N` (1-based); a pushed entry lets the browser back button walk the steps. */
function writeStepToUrl(n: number, push: boolean) {
  const url = new URL(window.location.href)
  if (url.searchParams.get('etapa') === String(n)) return
  url.searchParams.set('etapa', String(n))
  const href = `${url.pathname}${url.search}${url.hash}`
  if (push) window.history.pushState(null, '', href)
  else window.history.replaceState(null, '', href)
}

/**
 * Create/edit job as a stepper (CS-1025): [Empresa] → A vaga → Requisitos e habilidades →
 * Condições → Revisão (summary with "Alterar", live preview, status and publish). Each step
 * validates only its own fields; the step lives in `?etapa=N` and the draft in memory +
 * sessionStorage. The API body is the same as before (`formToJobInput`).
 */
export function JobForm({
  initial,
  companyName,
  submitLabel,
  onSubmit,
  onCancel,
  onDirtyChange,
  onCompanyRequired,
  companyStep,
  startAtReview,
  draftKey,
  draftBase = '',
  showStatus = true
}: JobFormProps) {
  const [values, setValues] = useState<JobFormValues>(() => loadJobDraft(draftKey, draftBase) ?? initial)
  const [errors, setErrors] = useState<JobErrors>({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const initialJson = useRef(JSON.stringify(initial))
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const dirty = JSON.stringify(values) !== initialJson.current

  const withCompany = Boolean(companyStep)
  const steps = useMemo(() => jobSteps(withCompany), [withCompany])
  const companyReady = companyStep ? companyStep.ready : true
  const lastIndex = steps.length - 1

  /** Step asked by the URL (deep link, reload, back/forward), never past an unfinished step. */
  const stepFromUrl = useCallback(
    (v: JobFormValues): JobStepKey => {
      const requested = stepFromSearch(window.location.search, steps.length) ?? (startAtReview ? lastIndex : 0)
      return steps[Math.min(requested, furthestReachable(steps, v, companyReady))].key
    },
    [steps, startAtReview, lastIndex, companyReady]
  )

  const [stepKey, setStepKey] = useState<JobStepKey>(() => stepFromUrl(values))
  /** Opened from "Alterar" on the review: the main button goes back to the review */
  const [returnToReview, setReturnToReview] = useState(false)
  const [pendingFocus, setPendingFocus] = useState<'heading' | JobField | null>(null)
  const pushNext = useRef(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const valuesRef = useRef(values)

  const index = Math.max(0, steps.findIndex(s => s.key === stepKey))
  const step = steps[index]

  useEffect(() => {
    valuesRef.current = values
  }, [values])

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  // Draft between steps and reloads; dropped once it matches the saved data again.
  useEffect(() => {
    if (dirty) saveJobDraft(draftKey, values, draftBase)
    else clearJobDraft(draftKey)
  }, [dirty, values, draftKey, draftBase])

  // Keeps ?etapa=N in sync: push on a move by the user, replace otherwise (first render).
  useEffect(() => {
    writeStepToUrl(index + 1, pushNext.current)
    pushNext.current = false
  }, [index])

  // Browser back/forward walks the steps.
  useEffect(() => {
    const onPop = () => {
      setStepKey(stepFromUrl(valuesRef.current))
      setReturnToReview(false)
      setFormError('')
      setPendingFocus('heading')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [stepFromUrl])

  const focusField = (f: JobField) => {
    const el = document.getElementById(jobFieldId(f))
    el?.scrollIntoView({ block: 'center' })
    el?.focus({ preventScroll: true })
  }

  // Focus once the step is on screen: its heading, or the first invalid field.
  useEffect(() => {
    if (!pendingFocus) return
    if (pendingFocus === 'heading') {
      window.scrollTo({ top: 0 })
      headingRef.current?.focus({ preventScroll: true })
    } else {
      focusField(pendingFocus)
    }
    setPendingFocus(null)
  }, [pendingFocus, stepKey])

  const goTo = (key: JobStepKey, focus: 'heading' | JobField = 'heading') => {
    pushNext.current = true
    setStepKey(key)
    setPendingFocus(focus)
  }

  const set = <K extends keyof JobFormValues>(key: K, value: JobFormValues[K]) => {
    setValues(v => ({ ...v, [key]: value }))
    setFormError('')
    const apiKey: Partial<Record<keyof JobFormValues, JobField>> = { salaryMin: 'salary_min', salaryMax: 'salary_max', salaryNegotiable: 'salary_negotiable' }
    const field = apiKey[key] ?? (key as JobField)
    setErrors(e => {
      const next = { ...e, [field]: undefined }
      // min/max are validated together
      if (field === 'salary_min' || field === 'salary_negotiable') next.salary_max = undefined
      return next
    })
  }

  /** Validates only the fields of `key`; focuses the first error. */
  const checkStep = (key: JobStepKey): boolean => {
    const errs = validateStep(key, values)
    const first = firstErrorField(errs, STEP_FIELDS[key])
    if (!first) return true
    setErrors(e => ({ ...e, ...errs }))
    setFormError('Revise os campos destacados para continuar.')
    focusField(first)
    return false
  }

  const next = () => {
    if (!checkStep(step.key)) return
    setFormError('')
    if (returnToReview) {
      setReturnToReview(false)
      goTo('revisao')
    } else {
      goTo(steps[Math.min(index + 1, lastIndex)].key)
    }
  }

  const back = () => {
    setFormError('')
    goTo(steps[Math.max(index - 1, 0)].key)
  }

  const change = (key: JobStepKey) => {
    setFormError('')
    setReturnToReview(true)
    goTo(key)
  }

  /** Errors of the whole form (client or 422) are shown on the step that owns the first one. */
  const showErrorsOnStep = (errs: JobErrors, message: string) => {
    const first = firstStepError(errs)
    setErrors(errs)
    setFormError(message)
    if (!first) return
    const owner = stepOfField(first)
    setReturnToReview(owner !== 'revisao')
    if (owner === stepKey) focusField(first)
    else goTo(owner, first)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (step.key !== 'revisao') return next()
    if (saving) return
    setFormError('')
    const errs = validateJob(values)
    if (Object.keys(errs).length) return showErrorsOnStep(errs, 'Revise os campos destacados antes de publicar.')
    setSaving(true)
    try {
      await onSubmit(formToJobInput(values))
      initialJson.current = JSON.stringify(values)
      clearJobDraft(draftKey)
      onDirtyChange?.(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Não conseguimos salvar a vaga. Tente novamente.'
      if (err instanceof CompanyApiError && err.status === 422 && err.fields.length) {
        showErrorsOnStep(serverFieldErrors(err.fields, JOB_FIELD_ORDER), message)
      } else if (err instanceof CompanyApiError && err.code === 'company_required') {
        onCompanyRequired?.()
        setFormError(message)
        goTo('empresa')
      } else {
        setFormError(message)
      }
    } finally {
      setSaving(false)
    }
  }

  const input = useMemo(() => formToJobInput(values), [values])
  const preview: MatchedJob = {
    id: 'preview',
    title: input.title,
    description: input.description,
    company: companyName ?? '',
    location: input.location,
    modality: input.modality,
    job_type: input.job_type,
    skills: input.skills,
    salary_min: input.salary_min,
    salary_max: input.salary_max,
    salary_negotiable: input.salary_negotiable,
    status: input.status,
    percent: null,
    applied: false
  }

  const descLength = values.description.trim().length
  const descOk = descLength >= JOB_LIMITS.descriptionMin
  const statusOption = STATUS_OPTIONS.find(o => o.value === values.status)
  const card = 'rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm'

  const errorBox = formError ? (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-lg font-semibold text-red-800">
      {formError}
    </p>
  ) : null

  const actions = (
    <div className="space-y-3">
      {errorBox}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <p className="hidden sm:block text-lg text-slate-600 mr-auto" aria-live="polite">
          {dirty ? 'Alterações não salvas' : 'Nenhuma alteração pendente'}
        </p>
        {!returnToReview && (
          index === 0 ? (
            <Button type="button" size="md" variant="secondary" onClick={onCancel}>Cancelar</Button>
          ) : (
            <Button type="button" size="md" variant="secondary" onClick={back}>Voltar</Button>
          )
        )}
        {step.key === 'revisao' ? (
          <Button type="submit" size="md" variant="primary" disabled={saving} aria-busy={saving} className="inline-flex items-center justify-center gap-2">
            {saving && <span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />}
            {saving ? 'Salvando…' : submitLabel}
          </Button>
        ) : (
          <Button type="submit" size="md" variant="primary">
            {returnToReview ? 'Voltar à revisão' : 'Continuar'}
          </Button>
        )}
      </div>
    </div>
  )

  const stepHeading = (
    <div>
      <h2 id="job-step-title" ref={headingRef} tabIndex={-1} className="text-xl md:text-2xl font-bold text-slate-900 focus:outline-none">
        {step.title}
      </h2>
      {STEP_INTRO[step.key] && <p className="mt-1 text-base text-slate-600">{STEP_INTRO[step.key]}</p>}
    </div>
  )

  const fields: Record<'vaga' | 'requisitos' | 'condicoes', ReactNode> = {
    vaga: (
      <>
        <ProfileField id={jobFieldId('title')} label="Título" required size="md" error={errors.title}
          hint="Seja específico: “Recepcionista de clínica” é melhor que “Recepcionista”.">
          {a => (
            <input {...a} type="text" maxLength={JOB_LIMITS.titleMax} value={values.title}
              onChange={e => set('title', e.target.value)} className={inputClass(errors.title, 'md')} />
          )}
        </ProfileField>
        <ProfileField id={jobFieldId('description')} label="Descrição da vaga" required size="md" error={errors.description}
          hint="Inclua atividades, requisitos (experiência, formação), benefícios e horário. A descrição é comparada com o perfil de cada candidato para sugerir as pessoas certas.">
          {a => (
            <div>
              <textarea {...a} rows={8} value={values.description}
                aria-describedby={[a['aria-describedby'], `${jobFieldId('description')}-count`].filter(Boolean).join(' ')}
                placeholder={'Atividades: atender clientes por telefone e e-mail...\nRequisitos: experiência com atendimento...\nBenefícios: vale-refeição, plano de saúde...'}
                onChange={e => set('description', e.target.value)}
                className={`${inputClass(errors.description, 'md')} resize-y leading-relaxed`} />
              <p id={`${jobFieldId('description')}-count`} className={`mt-1 text-lg ${descOk ? 'text-emerald-700' : 'text-slate-600'}`}>
                {descLength} caracteres{descOk ? ' ✓' : ` · mínimo ${JOB_LIMITS.descriptionMin}`}
              </p>
            </div>
          )}
        </ProfileField>
        <AgeBiasNotice fields={[
          { key: 'title', label: 'Título', value: values.title, onChange: v => set('title', v) },
          { key: 'description', label: 'Descrição da vaga', value: values.description, onChange: v => set('description', v) }
        ]} />
      </>
    ),
    requisitos: (
      <ProfileField id={jobFieldId('skills')} label="Habilidades desejadas" size="md" error={errors.skills}
        hint="Ex.: atendimento ao cliente, caixa, Excel. Se preferir não listar agora, é só continuar.">
        {a => <SkillsInput id={a.id} aria-describedby={a['aria-describedby']} value={values.skills} error={errors.skills}
          onChange={s => set('skills', s)} />}
      </ProfileField>
    ),
    condicoes: (
      <>
        <ProfileField id={jobFieldId('modality')} label="Modalidade" required size="md" error={errors.modality}>
          {a => (
            <Dropdown {...a} size="md" value={values.modality} options={MODALITY_OPTIONS} placeholder="Selecione"
              onChange={v => set('modality', v)} />
          )}
        </ProfileField>
        <ProfileField id={jobFieldId('location')} label="Local" size="md" error={errors.location}
          hint={values.modality === 'remoto' ? 'Opcional para vagas remotas. Ex.: “Todo o Brasil”.' : 'Cidade e estado. Ex.: Campinas, SP'}>
          {a => (
            <input {...a} type="text" maxLength={120} autoComplete="address-level2" value={values.location}
              onChange={e => set('location', e.target.value)} className={inputClass(errors.location, 'md')} />
          )}
        </ProfileField>
        <fieldset className="space-y-3">
          <legend className="text-base font-bold text-slate-800">
            Faixa salarial <span className="ml-1 text-lg font-normal text-slate-600">(opcional)</span>
          </legend>
          <p className="text-lg text-slate-600">Vagas com faixa salarial recebem candidaturas mais alinhadas.</p>
          <label htmlFor={jobFieldId('salary_negotiable')} className="flex min-h-[48px] w-fit items-center gap-3 cursor-pointer">
            <input id={jobFieldId('salary_negotiable')} type="checkbox" checked={values.salaryNegotiable}
              onChange={e => set('salaryNegotiable', e.target.checked)}
              className="h-5 w-5 rounded border-slate-400 accent-primary focus:outline-none focus:ring-4 focus:ring-primary/30" />
            <span className="text-base font-semibold text-slate-800">A combinar</span>
            <span className="text-lg text-slate-600">(não exibir valores)</span>
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <ProfileField id={jobFieldId('salary_min')} label="Mínimo" size="md" hideRequirement error={errors.salary_min}>
              {a => <MoneyInput {...a} value={values.salaryNegotiable ? '' : values.salaryMin} disabled={values.salaryNegotiable}
                error={errors.salary_min} onChange={v => set('salaryMin', v)} />}
            </ProfileField>
            <ProfileField id={jobFieldId('salary_max')} label="Máximo" size="md" hideRequirement error={errors.salary_max}>
              {a => <MoneyInput {...a} value={values.salaryNegotiable ? '' : values.salaryMax} disabled={values.salaryNegotiable}
                error={errors.salary_max} onChange={v => set('salaryMax', v)} />}
            </ProfileField>
          </div>
        </fieldset>
        <ProfileField id={jobFieldId('job_type')} label="Tipo de contratação" size="md" error={errors.job_type}>
          {a => (
            <Dropdown {...a} size="md" value={values.job_type} options={JOB_TYPE_OPTIONS}
              onChange={v => set('job_type', v as JobType)} />
          )}
        </ProfileField>
      </>
    )
  }

  const muted = (text: string) => <span className="text-slate-500">{text}</span>
  const salary = formatSalaryRange(input.salary_min, input.salary_max, input.salary_negotiable)
  const conditions = [modalityLabel(input.modality), input.location, salary, jobTypeLabel(input.job_type)].filter(Boolean).join(' · ')
  const summaryRows: { key: JobStepKey; label: string; value: ReactNode }[] = [
    ...(withCompany ? [{ key: 'empresa' as const, label: 'Empresa', value: companyName || muted('Não informada') }] : []),
    { key: 'vaga', label: 'A vaga', value: input.title || muted('Não informada') },
    { key: 'requisitos', label: 'Requisitos e habilidades', value: input.skills.length ? input.skills.join(', ') : muted('Nenhuma habilidade listada') },
    { key: 'condicoes', label: 'Condições', value: conditions || muted('Não informadas') }
  ]

  const previewPanel = (
    <section aria-labelledby="job-preview-title" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 id="job-preview-title" className="text-base font-bold text-slate-900">Como o candidato verá</h3>
        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-base font-semibold uppercase tracking-wide text-slate-700">Prévia</span>
      </div>
      <div data-testid="job-preview">
        <JobCard job={preview} preview />
      </div>
    </section>
  )

  const statusPanel = (
    <div className={`${card} space-y-3`}>
      <ProfileField id={jobFieldId('status')} label="Situação da vaga" required hideRequirement size="md" error={errors.status} hint={statusOption?.hint}>
        {a => (
          <Dropdown {...a} size="md" value={values.status} options={STATUS_OPTIONS}
            onChange={v => set('status', v as JobStatus)} />
        )}
      </ProfileField>
      {values.status !== 'open' && (
        <p className="text-lg text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          Com o status “{statusOption?.label}”, a vaga não aparece para os candidatos.
        </p>
      )}
    </div>
  )

  const review = (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:items-start">
      <div className="space-y-5 min-w-0">
        <section aria-labelledby="job-step-title" className={card}>
          {stepHeading}
          <dl className="mt-4 divide-y divide-slate-200" data-testid="job-summary">
            {summaryRows.map(row => (
              // dt/dd direto no grupo (o leitor de tela anuncia "termo/definição"); o botão fica num dd à direita.
              <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 py-3">
                <dt className="col-start-1 text-lg font-semibold text-slate-600">{row.label}</dt>
                <dd className="col-start-1 mt-0.5 text-base text-slate-900 break-words">{row.value}</dd>
                <dd className="col-start-2 row-span-2 row-start-1">
                  <Button type="button" size="md" variant="secondary" onClick={() => change(row.key)}
                    aria-label={`Alterar: ${row.label}`} className="shrink-0">
                    Alterar
                  </Button>
                </dd>
              </div>
            ))}
          </dl>
        </section>
        {!isDesktop && previewPanel}
        {showStatus && statusPanel}
        {actions}
      </div>
      {isDesktop && <aside className="sticky top-24 min-w-0" aria-label="Prévia da vaga">{previewPanel}</aside>}
    </div>
  )

  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <StepProgress current={index} steps={steps.map(s => s.short)} label="Etapas da vaga" />
      </div>
      {step.key === 'empresa' && companyStep ? (
        <section aria-labelledby="job-step-title" data-testid="company-block" className={`${card} max-w-3xl space-y-5`}>
          {stepHeading}
          {errorBox}
          {companyStep.render(() => {
            setFormError('')
            goTo(returnToReview ? 'revisao' : steps[1].key)
            setReturnToReview(false)
          })}
        </section>
      ) : (
        <form onSubmit={submit} noValidate aria-labelledby="job-step-title">
          {step.key === 'revisao' ? review : (
            <div className="max-w-3xl space-y-5">
              <section aria-labelledby="job-step-title" className={`${card} space-y-5`}>
                {stepHeading}
                {fields[step.key as 'vaga' | 'requisitos' | 'condicoes']}
              </section>
              {actions}
            </div>
          )}
        </form>
      )}
    </div>
  )
}
