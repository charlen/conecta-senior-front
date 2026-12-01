/**
 * "Preparar candidatura" (/vagas/:id/preparar), Titan #971 #972 #974:
 * - currículo adaptado à vaga (a IA reordena e realça o que já existe; diff e aceitar/editar/manter);
 * - carta de apresentação curta, editável, no tom escolhido;
 * - PDF acessível do currículo (base ou adaptado).
 * Nada aqui altera o perfil base: o que se salva fica ligado à vaga (à candidatura).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../components/atoms/Button'
import { Spinner } from '../components/atoms/Spinner'
import { ConfirmModal } from '../components/molecules/ConfirmModal'
import { ResumePdfButton } from '../components/molecules/ResumePdfButton'
import { AiConsentPanel } from '../components/organisms/AiConsentPanel'
import { TailorItemCard, type TailorDecision } from '../components/organisms/TailorItemCard'
import { AiResumeError, aiResumeApi } from '../services/aiResumeApi'
import { jobPrepApi } from '../services/jobPrepApi'
import type { JobPrep, LetterProposal, LetterTone, TailorProposal } from '../types/jobPrep'
import { fieldLabel, formatDateTime } from '../utils/aiResumeLabels'
import { Logo } from '../components/atoms/Logo'

const card = 'rounded-none md:rounded-[2rem] border-0 md:border border-slate-200 bg-white p-6 md:p-10 shadow-none md:shadow-sm'
const errorBox = 'rounded-2xl border-2 border-red-700 bg-red-50 p-5 text-xl text-red-900'
const message = (err: unknown) => (err as Error)?.message || 'Algo deu errado. Tente novamente.'
const LETTER_MAX = 3000

const TONE_INFO: Record<LetterTone, { titulo: string; descricao: string }> = {
  cordial: { titulo: 'Cordial', descricao: 'Próximo e simpático, sem perder a seriedade.' },
  formal: { titulo: 'Formal', descricao: 'Respeitoso, como numa carta de escritório.' },
  direto: { titulo: 'Direto', descricao: 'Frases curtas, vai logo ao ponto.' }
}

type AiTask = 'curriculo' | 'carta'

export function jobIdFromPath(path: string): string {
  const m = /^\/vagas\/([^/]+)\/preparar\/?$/.exec(path)
  return m ? decodeURIComponent(m[1]) : ''
}

function Checkbox({ id, checked, onChange, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-4 rounded-2xl border-2 border-slate-300 p-4 text-xl leading-relaxed text-slate-900">
      <input id={id} type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)}
        className="mt-1 h-7 w-7 shrink-0 accent-[#2563eb] focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30" />
      <span>{children}</span>
    </label>
  )
}

export default function PreparoCandidaturaPage() {
  const jobId = useMemo(() => jobIdFromPath(window.location.pathname), [])
  const [prep, setPrep] = useState<JobPrep | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [consentFor, setConsentFor] = useState<AiTask | null>(null)
  const [consentSaving, setConsentSaving] = useState(false)
  const [consentError, setConsentError] = useState<string | null>(null)

  // currículo
  const [proposal, setProposal] = useState<TailorProposal | null>(null)
  const [cvBusy, setCvBusy] = useState<'gerando' | 'salvando' | null>(null)
  const [cvError, setCvError] = useState<string | null>(null)
  const [decisions, setDecisions] = useState<Record<string, TailorDecision>>({})
  const [skillsDecision, setSkillsDecision] = useState<'pendente' | 'aceita' | 'mantida'>('pendente')
  const [sendCv, setSendCv] = useState(false)
  const [cvSaved, setCvSaved] = useState<string | null>(null)
  const [discard, setDiscard] = useState<AiTask | null>(null)
  const proposalRef = useRef<HTMLHeadingElement>(null)

  // carta
  const [tone, setTone] = useState<LetterTone>('cordial')
  const [letter, setLetter] = useState<LetterProposal | null>(null)
  const [letterText, setLetterText] = useState<string | null>(null)
  const [sendLetter, setSendLetter] = useState(false)
  const [letterBusy, setLetterBusy] = useState<'gerando' | 'salvando' | null>(null)
  const [letterError, setLetterError] = useState<string | null>(null)
  const [letterSaved, setLetterSaved] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const p = await jobPrepApi.get(jobId)
      setPrep(p)
      setSendCv(p.enviar_curriculo)
      setSendLetter(p.enviar_carta)
      if (p.carta?.tom) setTone(p.carta.tom)
      setLoadError(null)
    } catch (err) {
      setLoadError(message(err))
    }
  }, [jobId])

  useEffect(() => {
    if (!jobId) {
      setLoadError('Não encontramos esta vaga.')
      return
    }
    load()
  }, [jobId, load])

  const experiences = prep?.base.experiences ?? []

  // New proposal: move the focus to its title so screen readers start there
  useEffect(() => {
    if (proposal) proposalRef.current?.focus()
  }, [proposal])

  const suggestResume = async () => {
    setCvBusy('gerando')
    setCvError(null)
    setCvSaved(null)
    try {
      const p = await jobPrepApi.suggestResume(jobId)
      setProposal(p)
      setDecisions(Object.fromEntries(p.itens.map(i => [i.id, { status: 'pendente', texto: '' } as TailorDecision])))
      setSkillsDecision('pendente')
    } catch (err) {
      if (err instanceof AiResumeError && err.kind === 'consent_required') setConsentFor('curriculo')
      else setCvError(message(err))
    } finally {
      setCvBusy(null)
    }
  }

  const skillsChanged = !!proposal && proposal.habilidades.length > 0 &&
    proposal.habilidades.join('|') !== (prep?.base.skills ?? []).join('|')
  const pendingCount = proposal
    ? proposal.itens.filter(i => decisions[i.id]?.status === 'pendente').length + (skillsChanged && skillsDecision === 'pendente' ? 1 : 0)
    : 0

  const saveResume = async () => {
    if (!proposal || !prep) return
    if (pendingCount > 0) {
      setCvError(pendingCount === 1 ? 'Falta decidir 1 item acima.' : `Faltam decidir ${pendingCount} itens acima.`)
      return
    }
    const input: Parameters<typeof jobPrepApi.saveResume>[1] = { enviar: sendCv, experiencias: [] }
    for (const it of proposal.itens) {
      const d = decisions[it.id]
      if (!d || (d.status !== 'aceita' && d.status !== 'editada')) continue
      if (it.campo === 'headline') input.headline = d.texto
      else if (it.campo === 'summary') input.summary = d.texto
      else {
        const m = /^experiences\[(\d+)\]\.description$/.exec(it.campo)
        if (m) input.experiencias!.push({ indice: Number(m[1]), description: d.texto })
      }
    }
    if (skillsChanged && skillsDecision === 'aceita') input.skills = proposal.habilidades
    setCvBusy('salvando')
    setCvError(null)
    try {
      const p = await jobPrepApi.saveResume(jobId, input)
      setPrep(p)
      setProposal(null)
      setCvSaved('Pronto! O currículo para esta vaga foi salvo. Seu perfil continua como estava.')
    } catch (err) {
      setCvError(message(err))
    } finally {
      setCvBusy(null)
    }
  }

  /** Changes only "send with the application" of the saved version. */
  const toggleSendSavedCv = async (value: boolean) => {
    if (!prep?.curriculo) return
    const p = prep.curriculo.perfil
    setSendCv(value)
    setCvBusy('salvando')
    setCvError(null)
    try {
      const next = await jobPrepApi.saveResume(jobId, {
        headline: p.headline, summary: p.summary, skills: p.skills,
        experiencias: p.experiences.map((e, i) => ({ indice: i, description: e.description })), enviar: value
      })
      setPrep(next)
      setCvSaved(value ? 'Este currículo vai junto com a sua candidatura.' : 'Este currículo não vai junto com a candidatura.')
    } catch (err) {
      setSendCv(!value)
      setCvError(message(err))
    } finally {
      setCvBusy(null)
    }
  }

  const suggestLetter = async () => {
    setLetterBusy('gerando')
    setLetterError(null)
    setLetterSaved(null)
    try {
      const l = await jobPrepApi.suggestLetter(jobId, tone)
      setLetter(l)
      setLetterText(l.texto)
    } catch (err) {
      if (err instanceof AiResumeError && err.kind === 'consent_required') setConsentFor('carta')
      else setLetterError(message(err))
    } finally {
      setLetterBusy(null)
    }
  }

  const saveLetter = async () => {
    const texto = (letterText ?? '').trim()
    if (!texto) {
      setLetterError('Escreva a carta antes de salvar.')
      document.getElementById('carta-texto')?.focus()
      return
    }
    if (texto.length > LETTER_MAX) {
      setLetterError(`A carta pode ter até ${LETTER_MAX} caracteres. Deixe-a mais curta.`)
      document.getElementById('carta-texto')?.focus()
      return
    }
    setLetterBusy('salvando')
    setLetterError(null)
    try {
      const p = await jobPrepApi.saveLetter(jobId, { texto, tom: letter || prep?.carta ? tone : '', enviar: sendLetter })
      setPrep(p)
      setLetter(null)
      setLetterText(null)
      setLetterSaved('Pronto! A carta foi salva.')
    } catch (err) {
      setLetterError(message(err))
    } finally {
      setLetterBusy(null)
    }
  }

  const confirmDiscard = async () => {
    const what = discard
    setDiscard(null)
    try {
      if (what === 'curriculo') {
        setPrep(await jobPrepApi.deleteResume(jobId))
        setSendCv(false)
        setCvSaved('O currículo desta vaga foi descartado. Seu perfil continua como estava.')
      } else if (what === 'carta') {
        setPrep(await jobPrepApi.deleteLetter(jobId))
        setSendLetter(false)
        setLetterSaved('A carta foi descartada.')
      }
    } catch (err) {
      if (what === 'curriculo') setCvError(message(err))
      else setLetterError(message(err))
    }
  }

  const acceptConsent = async () => {
    setConsentSaving(true)
    setConsentError(null)
    try {
      await aiResumeApi.setConsent(true)
      const task = consentFor
      setConsentFor(null)
      if (task === 'curriculo') await suggestResume()
      else if (task === 'carta') await suggestLetter()
    } catch (err) {
      setConsentError(message(err))
    } finally {
      setConsentSaving(false)
    }
  }

  const header = (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
        <Logo className="h-10 sm:h-12" />
        <a href={`/vagas#job-${encodeURIComponent(jobId)}`}
          className="inline-flex min-h-[56px] items-center rounded-2xl border border-slate-300 px-5 text-xl font-semibold text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30">
          <span aria-hidden="true" className="mr-2">←</span>Vagas
        </a>
      </div>
    </header>
  )

  return (
    <div className="min-h-screen bg-slate-50">
      {header}
      <main className="mx-auto max-w-5xl space-y-3 px-0 py-0 md:space-y-8 md:px-6 md:py-10">
        <div className={card}>
          <h1 className="text-4xl font-extrabold text-slate-900 md:text-5xl">Preparar candidatura</h1>
          {prep ? (
            <p className="mt-3 text-xl leading-relaxed text-slate-800 md:text-2xl">
              Vaga: <strong>{prep.vaga.titulo}</strong>{prep.vaga.empresa ? ` — ${prep.vaga.empresa}` : ''}
            </p>
          ) : null}
          <p className="mt-3 text-xl leading-relaxed text-slate-700">
            Aqui você ajusta o currículo e escreve uma carta só para esta vaga. A IA sugere, você decide. Seu perfil não muda.
          </p>
        </div>

        {!prep && !loadError && (
          <div className={card} aria-busy="true">
            <p className="flex items-center gap-4 text-xl text-slate-800"><Spinner /> Carregando…</p>
          </div>
        )}
        {loadError && (
          <div className={card}>
            <p role="alert" className={errorBox}>{loadError}</p>
            <div className="mt-6 flex flex-col gap-3 md:flex-row">
              <Button variant="primary" onClick={() => load()}>Tentar de novo</Button>
              <Button variant="secondary" onClick={() => (window.location.href = '/vagas')}>Voltar para as vagas</Button>
            </div>
          </div>
        )}

        {prep && consentFor && (
          <div className={card}>
            <AiConsentPanel saving={consentSaving} error={consentError} onAccept={acceptConsent} onCancel={() => setConsentFor(null)} />
          </div>
        )}

        {prep && !consentFor && (
          <>
            {prep.vaga.status !== 'open' && (
              <div className={card}>
                <p role="status" className="rounded-2xl border-2 border-amber-600 bg-amber-50 p-5 text-xl text-slate-900">
                  Esta vaga não está mais recebendo candidaturas. Você ainda pode ver e baixar o que preparou.
                </p>
              </div>
            )}

            <section className={card} aria-labelledby="termos-title">
              <h2 id="termos-title" className="text-3xl font-bold text-slate-900">O que a vaga pede</h2>
              {prep.termos.length === 0 ? (
                <p className="mt-4 text-xl text-slate-700">A empresa não listou habilidades para esta vaga.</p>
              ) : (
                <>
                  <ul className="mt-5 space-y-3" aria-label="Habilidades que a vaga pede">
                    {prep.termos.map(t => (
                      <li key={t.termo} className={`flex items-start gap-4 rounded-2xl border-2 p-4 ${t.tem ? 'border-green-700 bg-green-50' : 'border-slate-300 bg-slate-50'}`}>
                        <span aria-hidden="true" className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl font-bold ${t.tem ? 'bg-green-700 text-white' : 'bg-slate-300 text-slate-900'}`}>
                          {t.tem ? '✓' : '–'}
                        </span>
                        <span className="text-xl leading-relaxed text-slate-900">
                          <strong>{t.termo}</strong>
                          {t.tem
                            ? <>: você tem.{t.aparece_como ? <> Aparece em “{t.aparece_como}”.</> : null}</>
                            : ': não aparece no seu perfil.'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {prep.termos.some(t => !t.tem) && (
                    <p className="mt-4 text-xl leading-relaxed text-slate-800">
                      Não colocamos no currículo o que não está no seu perfil. Se você tem essa experiência,{' '}
                      <a href="/meu-perfil" className="font-semibold text-[#1d4ed8] underline underline-offset-4">inclua no seu perfil</a> primeiro.
                    </p>
                  )}
                </>
              )}
            </section>

            <section className={card} aria-labelledby="cv-title">
              <h2 id="cv-title" className="text-3xl font-bold text-slate-900">Currículo para esta vaga</h2>
              {cvSaved && <p role="status" className="mt-4 rounded-2xl border-2 border-green-700 bg-green-50 p-5 text-xl text-slate-900">{cvSaved}</p>}

              {!proposal && prep.curriculo && (
                <div className="mt-5 space-y-5">
                  <p className="text-xl leading-relaxed text-slate-800">
                    Você salvou uma versão para esta vaga{prep.curriculo.salvo_em ? ` em ${formatDateTime(prep.curriculo.salvo_em)}` : ''}.
                  </p>
                  {prep.curriculo.desatualizado && (
                    <p role="status" className="rounded-2xl border-2 border-amber-600 bg-amber-50 p-5 text-xl text-slate-900">
                      Seu perfil mudou depois que esta versão foi salva. Se quiser, adapte de novo.
                    </p>
                  )}
                  <div className="rounded-2xl border-2 border-slate-200 p-5">
                    <p className="text-lg font-bold uppercase tracking-wide text-slate-700">Profissão</p>
                    <p className="mt-1 text-xl text-slate-900">{prep.curriculo.perfil.headline}</p>
                    {prep.curriculo.perfil.summary && (
                      <>
                        <p className="mt-4 text-lg font-bold uppercase tracking-wide text-slate-700">Resumo</p>
                        <p className="mt-1 whitespace-pre-line text-xl leading-relaxed text-slate-900">{prep.curriculo.perfil.summary}</p>
                      </>
                    )}
                    {prep.curriculo.perfil.skills.length > 0 && (
                      <>
                        <p className="mt-4 text-lg font-bold uppercase tracking-wide text-slate-700">Habilidades</p>
                        <p className="mt-1 text-xl text-slate-900">{prep.curriculo.perfil.skills.join(', ')}</p>
                      </>
                    )}
                  </div>
                  <Checkbox id="enviar-cv-salvo" checked={sendCv} onChange={toggleSendSavedCv}>
                    Enviar este currículo junto com a minha candidatura
                  </Checkbox>
                  <div className="flex flex-col gap-3 md:flex-row md:flex-wrap">
                    <ResumePdfButton jobId={jobId} label="Baixar este currículo em PDF" />
                    <Button variant="secondary" onClick={suggestResume} disabled={!!cvBusy}>Adaptar de novo</Button>
                    <Button variant="secondary" onClick={() => setDiscard('curriculo')} disabled={!!cvBusy}>Descartar esta versão</Button>
                  </div>
                </div>
              )}

              {!proposal && !prep.curriculo && (
                <div className="mt-4">
                  <p className="text-xl leading-relaxed text-slate-800">
                    A IA põe em primeiro lugar o que você já tem e que a vaga valoriza. Ela não acrescenta nada que não esteja no seu perfil.
                  </p>
                  <Button variant="primary" className="mt-5 w-full md:w-auto" onClick={suggestResume} disabled={!!cvBusy} aria-busy={cvBusy === 'gerando'}>
                    {cvBusy === 'gerando' ? 'Adaptando… pode levar alguns segundos' : 'Adaptar meu currículo para esta vaga'}
                  </Button>
                </div>
              )}

              {cvBusy === 'gerando' && (
                <p role="status" className="mt-4 flex items-center gap-4 text-xl text-slate-800"><Spinner /> A IA está lendo a vaga e o seu currículo…</p>
              )}

              {proposal && (
                <div className="mt-5 space-y-6">
                  <h3 ref={proposalRef} tabIndex={-1} className="text-2xl font-bold text-slate-900 focus:outline-none">
                    {proposal.itens.length === 0 && !skillsChanged ? 'Seu currículo já está bom para esta vaga' : 'Revise cada mudança'}
                  </h3>
                  {proposal.itens.length === 0 && !skillsChanged && (
                    <p className="text-xl leading-relaxed text-slate-800">A IA não encontrou nada para mudar sem inventar. Você pode usar o seu currículo como está.</p>
                  )}
                  {proposal.itens.map(it => (
                    <TailorItemCard key={it.id} item={it} where={fieldLabel(it.campo, experiences)}
                      decision={decisions[it.id] ?? { status: 'pendente', texto: '' }}
                      onDecide={d => { setDecisions(prev => ({ ...prev, [it.id]: d })); setCvError(null) }} />
                  ))}
                  {skillsChanged && (
                    <article aria-labelledby="skills-order-title" className={`rounded-3xl border-2 p-4 md:p-8 ${skillsDecision === 'pendente' ? 'border-slate-300 bg-white' : skillsDecision === 'aceita' ? 'border-green-700 bg-green-50' : 'border-slate-300 bg-slate-50'}`}>
                      <h4 id="skills-order-title" className="text-xl font-bold text-slate-900">Ordem das habilidades</h4>
                      <p className="mt-2 text-xl leading-relaxed text-slate-800">As mesmas habilidades, com as que a vaga pede primeiro. Nada é incluído ou retirado.</p>
                      <div className="mt-4 grid gap-4 md:grid-cols-2">
                        <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
                          <p className="text-lg font-bold uppercase tracking-wide text-slate-700">Hoje</p>
                          <ol className="mt-2 list-decimal pl-6 text-xl leading-relaxed text-slate-900">{prep.base.skills.map(s => <li key={s}>{s}</li>)}</ol>
                        </div>
                        <div className="rounded-2xl border-2 border-green-700 bg-white p-4">
                          <p className="text-lg font-bold uppercase tracking-wide text-green-800">Para esta vaga</p>
                          <ol className="mt-2 list-decimal pl-6 text-xl leading-relaxed text-slate-900">{proposal.habilidades.map(s => <li key={s}>{s}</li>)}</ol>
                        </div>
                      </div>
                      {skillsDecision === 'pendente' ? (
                        <div className="mt-6 flex flex-col gap-3 md:flex-row">
                          <Button variant="primary" onClick={() => { setSkillsDecision('aceita'); setCvError(null) }}>Aceitar a nova ordem</Button>
                          <Button variant="secondary" onClick={() => { setSkillsDecision('mantida'); setCvError(null) }}>Manter a ordem de hoje</Button>
                        </div>
                      ) : (
                        <div className="mt-4">
                          <p role="status" className="text-xl text-slate-900">
                            {skillsDecision === 'aceita' ? '✓ Você aceitou a nova ordem.' : 'Você manteve a ordem de hoje.'}
                          </p>
                          <Button variant="secondary" className="mt-3 w-full md:w-auto" onClick={() => setSkillsDecision('pendente')}>Mudar minha decisão</Button>
                        </div>
                      )}
                    </article>
                  )}
                  <Checkbox id="enviar-cv" checked={sendCv} onChange={setSendCv}>
                    Enviar este currículo junto com a minha candidatura
                  </Checkbox>
                  {cvError && <p role="alert" className={errorBox}>{cvError}</p>}
                  <div className="flex flex-col gap-3 md:flex-row">
                    <Button variant="primary" onClick={saveResume} disabled={!!cvBusy}>
                      {cvBusy === 'salvando' ? 'Salvando…' : 'Salvar o currículo desta vaga'}
                    </Button>
                    <Button variant="secondary" onClick={() => { setProposal(null); setCvError(null) }} disabled={!!cvBusy}>Agora não</Button>
                  </div>
                  {pendingCount > 0 && <p className="text-lg text-slate-700">{pendingCount === 1 ? 'Falta decidir 1 item.' : `Faltam decidir ${pendingCount} itens.`}</p>}
                </div>
              )}
              {!proposal && cvError && <p role="alert" className={`mt-4 ${errorBox}`}>{cvError}</p>}
            </section>

            <section className={card} aria-labelledby="carta-title">
              <h2 id="carta-title" className="text-3xl font-bold text-slate-900">Carta de apresentação</h2>
              <p className="mt-3 text-xl leading-relaxed text-slate-800">
                Uma mensagem curta para a empresa, com o seu jeito. É opcional.
              </p>
              {letterSaved && <p role="status" className="mt-4 rounded-2xl border-2 border-green-700 bg-green-50 p-5 text-xl text-slate-900">{letterSaved}</p>}

              {letterText === null && prep.carta && (
                <div className="mt-5 space-y-5">
                  <div className="rounded-2xl border-2 border-slate-200 p-5">
                    <p className="whitespace-pre-line text-xl leading-relaxed text-slate-900">{prep.carta.texto}</p>
                  </div>
                  <p className="text-xl text-slate-800">
                    {prep.enviar_carta ? 'Esta carta vai junto com a sua candidatura.' : 'Esta carta não vai junto com a candidatura.'}
                  </p>
                  <div className="flex flex-col gap-3 md:flex-row">
                    <Button variant="primary" onClick={() => { setLetterText(prep.carta!.texto); setLetterSaved(null) }}>Editar a carta</Button>
                    <Button variant="secondary" onClick={() => setDiscard('carta')}>Descartar a carta</Button>
                  </div>
                </div>
              )}

              {letterText === null && !prep.carta && (
                <div className="mt-5 space-y-5">
                  <fieldset>
                    <legend className="text-xl font-bold text-slate-900">Como você quer soar?</legend>
                    <div className="mt-3 grid gap-3 md:grid-cols-3">
                      {prep.tons.map(t => (
                        <label key={t} className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 ${tone === t ? 'border-[#2563eb] bg-blue-50' : 'border-slate-300 bg-white'}`}>
                          <input type="radio" name="tom" value={t} checked={tone === t} onChange={() => setTone(t)}
                            className="mt-1 h-6 w-6 shrink-0 accent-[#2563eb] focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30" />
                          <span>
                            <span className="block text-xl font-bold text-slate-900">{TONE_INFO[t].titulo}</span>
                            <span className="block text-lg text-slate-700">{TONE_INFO[t].descricao}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="flex flex-col gap-3 md:flex-row">
                    <Button variant="primary" onClick={suggestLetter} disabled={!!letterBusy} aria-busy={letterBusy === 'gerando'}>
                      {letterBusy === 'gerando' ? 'Escrevendo… pode levar alguns segundos' : 'Sugerir uma carta'}
                    </Button>
                    <Button variant="secondary" onClick={() => { setLetter(null); setLetterText(''); setLetterSaved(null) }} disabled={!!letterBusy}>
                      Escrever a minha carta
                    </Button>
                  </div>
                  {letterBusy === 'gerando' && <p role="status" className="flex items-center gap-4 text-xl text-slate-800"><Spinner /> A IA está escrevendo uma sugestão…</p>}
                </div>
              )}

              {letterText !== null && (
                <div className="mt-5 space-y-5">
                  {letter?.bloqueada && (
                    <p role="alert" className="rounded-2xl border-2 border-amber-600 bg-amber-50 p-5 text-xl leading-relaxed text-slate-900">
                      <strong>Atenção:</strong> {letter.motivo_bloqueio || 'a sugestão cita algo que não está no seu perfil.'} Apague esse trecho antes de salvar.
                    </p>
                  )}
                  {letter?.pergunta && (
                    <p className="rounded-2xl border-2 border-amber-600 bg-amber-50 p-5 text-xl leading-relaxed text-slate-900">{letter.pergunta} Troque [?] pelo número ou apague esse trecho.</p>
                  )}
                  {letter?.explicacao && (
                    <div className="rounded-2xl bg-blue-50 p-4 md:p-5">
                      <p className="text-xl leading-relaxed text-slate-900"><strong>Sobre esta sugestão:</strong> {letter.explicacao} Leia e mude o que quiser: a carta é sua.</p>
                    </div>
                  )}
                  {(letter?.avisos.length ?? 0) > 0 && (
                    <p className="rounded-2xl border-2 border-amber-600 bg-amber-50 p-5 text-xl leading-relaxed text-slate-900">
                      Sugerimos tirar {letter!.avisos.map(a => `“${a}”`).join(', ')}: fala da idade e não da sua experiência.
                    </p>
                  )}
                  <div>
                    <label htmlFor="carta-texto" className="block text-xl font-bold text-slate-900">Sua carta</label>
                    <textarea id="carta-texto" value={letterText} onChange={e => { setLetterText(e.target.value); setLetterError(null) }}
                      aria-describedby="carta-contador" aria-invalid={!!letterError}
                      className="mt-3 min-h-[320px] w-full rounded-2xl border-2 border-slate-400 bg-white p-4 text-xl leading-relaxed focus:border-[#2563eb] focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30" />
                    <p id="carta-contador" className={`mt-1 text-lg ${letterText.length > LETTER_MAX ? 'font-semibold text-red-800' : 'text-slate-700'}`}>
                      {letterText.length} de {LETTER_MAX} caracteres
                    </p>
                  </div>
                  <Checkbox id="enviar-carta" checked={sendLetter} onChange={setSendLetter}>
                    Enviar esta carta junto com a minha candidatura
                  </Checkbox>
                  {letterError && <p role="alert" className={errorBox}>{letterError}</p>}
                  <div className="flex flex-col gap-3 md:flex-row">
                    <Button variant="primary" onClick={saveLetter} disabled={!!letterBusy}>{letterBusy === 'salvando' ? 'Salvando…' : 'Salvar a carta'}</Button>
                    <Button variant="secondary" onClick={() => { setLetter(null); setLetterText(null); setLetterError(null) }} disabled={!!letterBusy}>Cancelar</Button>
                  </div>
                </div>
              )}
              {letterText === null && letterError && <p role="alert" className={`mt-4 ${errorBox}`}>{letterError}</p>}
            </section>

            <section className={card} aria-labelledby="pdf-title">
              <h2 id="pdf-title" className="text-3xl font-bold text-slate-900">Currículo em PDF</h2>
              <p className="mt-3 text-xl leading-relaxed text-slate-800">
                Um arquivo com letra grande, que programas de seleção e leitores de tela conseguem ler.
              </p>
              <div className="mt-5 flex flex-col gap-3 md:flex-row md:flex-wrap">
                <ResumePdfButton label="Baixar meu currículo de sempre" />
                {prep.curriculo && <ResumePdfButton jobId={jobId} label="Baixar o currículo desta vaga" />}
              </div>
            </section>

            <section className={card} aria-labelledby="candidatura-title">
              <h2 id="candidatura-title" className="text-3xl font-bold text-slate-900">Sua candidatura</h2>
              {prep.candidatado ? (
                <p className="mt-3 text-xl leading-relaxed text-slate-800">
                  <span aria-hidden="true" className="font-bold text-green-800">✓ </span>
                  Você já se candidatou a esta vaga. O que você marcar para enviar, a empresa também vê.
                </p>
              ) : (
                <>
                  <p className="mt-3 text-xl leading-relaxed text-slate-800">
                    Quando estiver pronto, volte para a vaga e toque em “Candidatar-me”. O que você marcou para enviar vai junto.
                  </p>
                  <Button variant="primary" className="mt-5 w-full md:w-auto" onClick={() => (window.location.href = `/vagas#job-${encodeURIComponent(jobId)}`)}>
                    Ir para a vaga
                  </Button>
                </>
              )}
            </section>
          </>
        )}
      </main>
      <ConfirmModal
        open={discard !== null}
        tone="danger"
        title={discard === 'curriculo' ? 'Descartar o currículo desta vaga?' : 'Descartar a carta?'}
        message={discard === 'curriculo' ? 'A versão para esta vaga será apagada. Seu perfil continua como está.' : 'A carta desta vaga será apagada.'}
        confirmLabel="Sim, descartar"
        cancelLabel="Não, manter"
        onConfirm={confirmDiscard}
        onCancel={() => setDiscard(null)}
      />
    </div>
  )
}
