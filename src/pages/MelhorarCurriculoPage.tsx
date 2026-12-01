/**
 * "Melhorar meu currículo com IA" (/melhorar-curriculo), the main differentiator.
 * Titan CS-0955 (diagnóstico), CS-0957..0961 (sugestões e decisões), CS-0967 (versões),
 * CS-0979 (consentimento), CS-1027 (revisão "uma de cada vez"), CS-0968 (?vaga=ID: destacar a
 * experiência que combina com a vaga). All API calls go through services/aiResumeApi.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { ConfirmModal } from '../components/molecules/ConfirmModal'
import { AiConsentPanel } from '../components/organisms/AiConsentPanel'
import { ProfileDiagnosis } from '../components/organisms/ProfileDiagnosis'
import { SuggestionCard, type SuggestionCardState, type SuggestionStatus } from '../components/organisms/SuggestionCard'
import { SuggestionReview } from '../components/organisms/SuggestionReview'
import { VersionHistory } from '../components/organisms/VersionHistory'
import { AiResumeError, aiResumeApi, toSession } from '../services/aiResumeApi'
import { INTERVIEW_SUGGESTIONS_KEY } from '../services/interviewApi'
import { profileApi } from '../services/profileApi'
import type { Diagnosis, ProfileVersion, SuggestionDecision, SuggestionSession } from '../types/aiResume'
import type { CandidateExperience } from '../types/candidate'
import { fieldLabel, formatDateTime, groupSuggestions } from '../utils/aiResumeLabels'
import { loadReviewMode, saveReviewMode, type ReviewMode } from '../utils/suggestionReview'
import { Logo } from '../components/atoms/Logo'

type Phase = 'loading' | 'consent' | 'ready' | 'error'
type GenState = 'idle' | 'loading' | 'done' | 'unavailable' | 'error'
type CardState = SuggestionCardState

const card = 'rounded-none md:rounded-[2rem] border-0 md:border border-slate-200 bg-white p-6 md:p-10 shadow-none md:shadow-sm'
const message = (err: unknown) => (err as Error)?.message || 'Algo deu errado. Tente novamente.'
/** Job the candidate came from ("Destacar minha experiência para esta vaga" on /vagas), CS-0968 */
const vagaFromUrl = () => new URLSearchParams(window.location.search).get('vaga')?.trim() || null

export default function MelhorarCurriculoPage() {
  const [phase, setPhase] = useState<Phase>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [consentSaving, setConsentSaving] = useState(false)
  const [consentError, setConsentError] = useState<string | null>(null)

  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null)
  const [diagError, setDiagError] = useState<string | null>(null)
  const [experiences, setExperiences] = useState<CandidateExperience[]>([])

  const [gen, setGen] = useState<GenState>('idle')
  const [genError, setGenError] = useState<string | null>(null)
  const [session, setSession] = useState<SuggestionSession | null>(null)
  const [cards, setCards] = useState<Record<string, CardState>>({})
  const [updated, setUpdated] = useState<{ embedding: boolean } | null>(null)
  const [reviewMode, setReviewMode] = useState<ReviewMode>(loadReviewMode)

  const [versions, setVersions] = useState<ProfileVersion[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [versionsError, setVersionsError] = useState<string | null>(null)
  const [restoreTarget, setRestoreTarget] = useState<ProfileVersion | null>(null)
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [restored, setRestored] = useState<string | null>(null)

  const [revokeOpen, setRevokeOpen] = useState(false)
  const [revokeError, setRevokeError] = useState<string | null>(null)
  const suggestionsRef = useRef<HTMLHeadingElement>(null)
  /** Came from the voice interview (CS-1050): 'com' = its suggestions are shown, 'sem' = none came along */
  const [fromInterview, setFromInterview] = useState<'com' | 'sem' | null>(null)
  const [vaga, setVaga] = useState<{ id: string; titulo: string } | null>(() => {
    const id = vagaFromUrl()
    return id ? { id, titulo: '' } : null
  })

  const loadDiagnosis = useCallback(async () => {
    try {
      setDiagnosis(await aiResumeApi.getDiagnosis())
      setDiagError(null)
    } catch (err) {
      if (err instanceof AiResumeError && err.kind === 'consent_required') setPhase('consent')
      else setDiagError(message(err))
    }
  }, [])

  const loadVersions = useCallback(async () => {
    setVersionsLoading(true)
    try {
      setVersions(await aiResumeApi.listVersions())
      setVersionsError(null)
    } catch (err) {
      setVersionsError(message(err))
    } finally {
      setVersionsLoading(false)
    }
  }, [])

  /** Suggestions the interview created (EntrevistaPage stores the finish response): shown without generating new ones. */
  const takeInterviewSuggestions = useCallback(() => {
    let raw: string | null
    try {
      raw = sessionStorage.getItem(INTERVIEW_SUGGESTIONS_KEY)
      sessionStorage.removeItem(INTERVIEW_SUGGESTIONS_KEY)
    } catch {
      raw = null
    }
    const fromUrl = new URLSearchParams(window.location.search).get('origem') === 'entrevista'
    let s: SuggestionSession | null
    try {
      s = raw ? toSession(JSON.parse(raw)) : null
    } catch {
      s = null
    }
    if (!s) {
      if (fromUrl) setFromInterview('sem')
      return
    }
    setSession(s)
    setCards(Object.fromEntries(s.sugestoes.map(x => [x.id, { status: 'pendente', busy: false, error: null } as CardState])))
    setGen('done')
    setFromInterview('com')
    requestAnimationFrame(() => suggestionsRef.current?.focus())
  }, [])

  const loadMain = useCallback(async () => {
    setPhase('ready')
    takeInterviewSuggestions()
    profileApi.getMine().then(r => setExperiences(r.profile.experiences)).catch(() => undefined)
    const vagaId = vagaFromUrl()
    if (vagaId) void aiResumeApi.jobTitle(vagaId).then(titulo => setVaga(v => (v && v.id === vagaId ? { ...v, titulo } : v)))
    await Promise.all([loadDiagnosis(), loadVersions()])
  }, [loadDiagnosis, loadVersions, takeInterviewSuggestions])

  useEffect(() => {
    aiResumeApi
      .getConsent()
      .then(c => (c.aceito ? loadMain() : setPhase('consent')))
      .catch(err => {
        setLoadError(message(err))
        setPhase('error')
      })
  }, [loadMain])

  const accept = async () => {
    setConsentSaving(true)
    setConsentError(null)
    try {
      await aiResumeApi.setConsent(true)
      window.scrollTo(0, 0)
      await loadMain()
    } catch (err) {
      setConsentError(message(err))
    } finally {
      setConsentSaving(false)
    }
  }

  const revoke = async () => {
    setRevokeOpen(false)
    setRevokeError(null)
    try {
      await aiResumeApi.setConsent(false)
      setSession(null)
      setGen('idle')
      setUpdated(null)
      setPhase('consent')
      window.scrollTo(0, 0)
    } catch (err) {
      setRevokeError(message(err))
    }
  }

  const generate = async () => {
    setGen('loading')
    setGenError(null)
    setUpdated(null)
    try {
      const s = await aiResumeApi.generate(undefined, vaga?.id)
      setSession(s)
      setCards(Object.fromEntries(s.sugestoes.map(x => [x.id, { status: 'pendente', busy: false, error: null } as CardState])))
      setGen('done')
      requestAnimationFrame(() => suggestionsRef.current?.focus())
    } catch (err) {
      if (err instanceof AiResumeError && err.kind === 'consent_required') {
        setPhase('consent')
        setGen('idle')
        return
      }
      setGen(err instanceof AiResumeError && err.kind === 'ai_unavailable' ? 'unavailable' : 'error')
      setGenError(message(err))
      // unknown/closed job: the next try is for the whole résumé
      if (err instanceof AiResumeError && err.status === 404) setVaga(null)
    }
  }

  const changeReviewMode = (mode: ReviewMode) => {
    setReviewMode(mode)
    saveReviewMode(mode)
  }

  /** Resolves with the new status, or null when it failed (the card shows the error). */
  const decide = async (id: string, decisao: SuggestionDecision, texto?: string): Promise<SuggestionStatus | null> => {
    setCards(prev => ({ ...prev, [id]: { ...prev[id], busy: true, error: null } }))
    try {
      const result = await aiResumeApi.decide(id, decisao, texto)
      const status: SuggestionStatus = decisao === 'aceitar' ? 'aceita' : decisao === 'editar' ? 'editada' : 'recusada'
      setCards(prev => ({ ...prev, [id]: { status, busy: false, error: null } }))
      if (decisao !== 'recusar') {
        setUpdated(prev => ({ embedding: result.embedding_atualizado || !!prev?.embedding }))
        void loadDiagnosis()
        void loadVersions()
      }
      return status
    } catch (err) {
      if (err instanceof AiResumeError && err.kind === 'already_decided') {
        setCards(prev => ({ ...prev, [id]: { status: 'ja_decidida', busy: false, error: null } }))
        return 'ja_decidida'
      }
      setCards(prev => ({ ...prev, [id]: { ...prev[id], busy: false, error: message(err) } }))
      return null
    }
  }

  const restore = async () => {
    const target = restoreTarget
    if (!target) return
    setRestoreTarget(null)
    setRestoringId(target.id)
    setRestored(null)
    try {
      await aiResumeApi.restoreVersion(target.id)
      setRestored(`Pronto! Seu currículo voltou a ficar como estava em ${formatDateTime(target.created_at)}.`)
      setUpdated(null)
      await Promise.all([loadDiagnosis(), loadVersions()])
    } catch (err) {
      setVersionsError(message(err))
    } finally {
      setRestoringId(null)
    }
  }

  const sugestoes = session?.sugestoes ?? []
  const reviewable = sugestoes.filter(s => !s.bloqueada)
  const reviewed = reviewable.filter(s => cards[s.id] && cards[s.id].status !== 'pendente').length
  const groups = groupSuggestions(sugestoes)
  const updatedBanner = updated && (
    <div role="status" className="rounded-2xl border-2 border-green-700 bg-green-50 p-6">
      <p className="text-xl font-bold text-slate-900">
        <span aria-hidden="true">✓ </span>Seu currículo foi atualizado.
      </p>
      {updated.embedding && (
        <p className="mt-2 text-xl leading-relaxed text-slate-900">
          Suas vagas compatíveis foram recalculadas.{' '}
          <a href="/vagas" className="font-semibold text-[#1d4ed8] underline underline-offset-4">Ver minhas vagas</a>
        </p>
      )}
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <Logo className="h-10 sm:h-12" />
          <a
            href="/vagas"
            className="inline-flex min-h-[56px] items-center rounded-2xl border border-slate-300 px-5 text-xl font-semibold text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30"
          >
            <span aria-hidden="true" className="mr-2">←</span>Vagas
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-3 md:space-y-8 px-0 py-0 md:px-6 md:py-10">
        <div className={card}>
          <h1 className="text-4xl font-extrabold text-slate-900 md:text-5xl">Melhorar meu currículo com IA</h1>
          <p className="mt-3 text-xl leading-relaxed text-slate-800 md:text-2xl">
            Veja como está o seu currículo e receba sugestões. Nada muda sem a sua decisão.
          </p>
        </div>

        {phase === 'loading' && (
          <div className={card} aria-busy="true">
            <p className="flex items-center gap-4 text-xl text-slate-800"><Spinner /> Carregando…</p>
          </div>
        )}

        {phase === 'error' && (
          <div className={card}>
            <p role="alert" className="rounded-2xl border-2 border-red-700 bg-red-50 p-5 text-xl text-red-900">{loadError}</p>
            <Button variant="primary" className="mt-6 w-full md:w-auto" onClick={() => window.location.reload()}>Tentar de novo</Button>
          </div>
        )}

        {phase === 'consent' && (
          <div className={card}>
            <AiConsentPanel saving={consentSaving} error={consentError} onAccept={accept} onCancel={() => (window.location.href = '/vagas')} />
          </div>
        )}

        {phase === 'ready' && (
          <>
            <div className={card}>
              {diagError && <p role="alert" className="rounded-2xl border-2 border-red-700 bg-red-50 p-5 text-xl text-red-900">{diagError}</p>}
              {!diagnosis && !diagError && <p className="flex items-center gap-4 text-xl text-slate-800"><Spinner /> Analisando seu currículo…</p>}
              {diagnosis && <ProfileDiagnosis diagnosis={diagnosis} experiences={experiences} />}
            </div>

            <section className={card} aria-labelledby="sugestoes-title">
              <h2 id="sugestoes-title" ref={suggestionsRef} tabIndex={-1} className="text-3xl font-bold text-slate-900 focus:outline-none">
                Sugestões para o seu currículo
              </h2>

              {vaga && (
                <div className="mt-4 rounded-2xl border-2 border-[#2563eb] bg-blue-50 p-5">
                  <p className="text-xl leading-relaxed text-slate-900">
                    <strong>Sugestões para a vaga{vaga.titulo ? ` “${vaga.titulo}”` : ' que você escolheu'}.</strong> A IA vai sugerir colocar primeiro
                    as suas experiências mais recentes e as que mais combinam com ela. Nenhuma experiência sai do seu currículo.
                  </p>
                  <a href="/melhorar-curriculo" className="mt-2 inline-flex min-h-[48px] items-center text-xl font-semibold text-[#1d4ed8] underline underline-offset-4">
                    Ver sugestões para o currículo todo
                  </a>
                </div>
              )}

              {fromInterview && (
                <p className="mt-4 rounded-2xl border-2 border-[#2563eb] bg-blue-50 p-5 text-xl leading-relaxed text-slate-900">
                  {fromInterview === 'com'
                    ? 'Estas sugestões vêm das respostas da sua entrevista. Confira cada uma: nada muda no seu currículo sem a sua decisão.'
                    : 'Sua entrevista terminou e as respostas foram guardadas. Toque em Gerar sugestões para ver o que melhorar no seu currículo.'}
                </p>
              )}

              {gen !== 'done' && gen !== 'loading' && (
                <>
                  <p className="mt-3 text-xl leading-relaxed text-slate-800">
                    A IA lê o seu currículo e sugere textos mais claros. Você vê o antes e o depois e decide cada mudança.
                  </p>
                  {diagnosis && !diagnosis.ia_disponivel && gen === 'idle' && (
                    <p className="mt-4 rounded-2xl border-2 border-amber-600 bg-amber-50 p-5 text-xl text-slate-900">
                      A ajuda da IA pode estar fora do ar agora. Se não funcionar, tente mais tarde.
                    </p>
                  )}
                </>
              )}

              {gen === 'loading' && (
                <div role="status" className="mt-6 flex items-start gap-4 rounded-2xl bg-blue-50 p-6">
                  <Spinner className="shrink-0" aria-hidden="true" role={undefined} aria-label={undefined} />
                  <p className="text-xl leading-relaxed text-slate-900">
                    <strong>Estamos lendo o seu currículo com calma.</strong> Isso pode levar até um minuto. Não feche esta página.
                  </p>
                </div>
              )}

              {(gen === 'unavailable' || gen === 'error') && (
                <div role="alert" className="mt-6 rounded-2xl border-2 border-amber-600 bg-amber-50 p-6">
                  <p className="text-xl font-bold text-slate-900">
                    {gen === 'unavailable' ? 'A ajuda da IA está fora do ar agora' : 'Não conseguimos criar as sugestões'}
                  </p>
                  <p className="mt-2 text-xl leading-relaxed text-slate-900">
                    {gen === 'unavailable'
                      ? 'Seu currículo não foi alterado. Tente de novo daqui a pouco ou mais tarde.'
                      : genError}
                  </p>
                </div>
              )}

              {gen !== 'loading' && gen !== 'done' && (
                <Button variant="primary" className="mt-6 w-full md:w-auto" onClick={generate}>
                  {gen === 'idle' ? (vaga ? 'Gerar sugestões para esta vaga' : 'Gerar sugestões') : 'Tentar de novo'}
                </Button>
              )}

              {gen === 'done' && (
                <div className="mt-4 space-y-8">
                  {sugestoes.length > 0 && (
                    <Button
                      variant="secondary"
                      className="w-full md:w-auto"
                      onClick={() => changeReviewMode(reviewMode === 'uma' ? 'todas' : 'uma')}
                    >
                      {reviewMode === 'uma' ? 'Ver todas de uma vez' : 'Ver uma de cada vez'}
                    </Button>
                  )}

                  {reviewMode === 'todas' && updatedBanner}

                  {sugestoes.length === 0 ? (
                    <p className="text-xl text-slate-800">A IA não encontrou nada para mudar. Seu currículo já está bem escrito.</p>
                  ) : reviewMode === 'uma' ? (
                    <SuggestionReview
                      key={session?.sessao_id}
                      items={groups.flatMap(g =>
                        g.sugestoes.map(s => ({ suggestion: s, where: fieldLabel(s.campo, experiences), groupTitle: g.titulo, groupDescription: g.descricao }))
                      )}
                      cards={cards}
                      onDecide={decide}
                      jobsRecalculated={!!updated?.embedding}
                    />
                  ) : (
                    reviewable.length > 0 && (
                      <div>
                        <p className="text-xl font-bold text-slate-900" aria-live="polite">
                          {reviewed === reviewable.length ? 'Pronto! Você revisou todas as sugestões.' : `${reviewed} de ${reviewable.length} revisadas`}
                        </p>
                        <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
                          <div className="h-full bg-[#2563eb]" style={{ width: `${Math.round((reviewed / reviewable.length) * 100)}%` }} />
                        </div>
                      </div>
                    )
                  )}

                  {reviewMode === 'todas' && groups.map(g => (
                    <section key={g.tipo} aria-labelledby={`grupo-${g.tipo}`} className="space-y-4">
                      <div>
                        <h3 id={`grupo-${g.tipo}`} className="text-2xl font-bold text-slate-900">{g.titulo}</h3>
                        <p className="mt-1 text-xl text-slate-800">{g.descricao}</p>
                      </div>
                      {g.sugestoes.map(s => (
                        <SuggestionCard
                          key={s.id}
                          suggestion={s}
                          where={fieldLabel(s.campo, experiences)}
                          status={cards[s.id]?.status ?? 'pendente'}
                          busy={cards[s.id]?.busy ?? false}
                          error={cards[s.id]?.error ?? null}
                          onDecide={(d, t) => void decide(s.id, d, t)}
                        />
                      ))}
                    </section>
                  ))}

                  <Button variant="secondary" className="w-full md:w-auto" onClick={generate}>Gerar novas sugestões</Button>
                </div>
              )}
            </section>

            <div className={card}>
              {restored && (
                <p role="status" className="mb-6 rounded-2xl border-2 border-green-700 bg-green-50 p-5 text-xl font-semibold text-slate-900">
                  {restored}
                </p>
              )}
              <VersionHistory versions={versions} loading={versionsLoading && versions.length === 0} error={versionsError} busyId={restoringId} onRestore={setRestoreTarget} />
            </div>

            <div className={card}>
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <p className="text-xl text-slate-800">Não quer mais a ajuda da IA? Você pode desligar quando quiser.</p>
                <Button variant="secondary" onClick={() => setRevokeOpen(true)}>Desligar a ajuda da IA</Button>
              </div>
              {revokeError && <p role="alert" className="mt-4 rounded-2xl border-2 border-red-700 bg-red-50 p-4 text-xl text-red-900">{revokeError}</p>}
            </div>
          </>
        )}
      </main>

      <ConfirmModal
        open={restoreTarget !== null}
        title="Voltar para esta versão?"
        message={`Seu currículo volta a ficar como estava em ${restoreTarget ? formatDateTime(restoreTarget.created_at) : ''}. A versão de agora fica guardada no histórico.`}
        confirmLabel="Sim, voltar"
        cancelLabel="Não, manter como está"
        onConfirm={restore}
        onCancel={() => setRestoreTarget(null)}
      />
      <ConfirmModal
        open={revokeOpen}
        tone="danger"
        title="Desligar a ajuda da IA?"
        message="A IA deixa de ler o seu currículo. As mudanças que você já aceitou continuam no seu currículo."
        confirmLabel="Sim, desligar"
        cancelLabel="Não, continuar usando"
        onConfirm={revoke}
        onCancel={() => setRevokeOpen(false)}
      />
    </div>
  )
}
