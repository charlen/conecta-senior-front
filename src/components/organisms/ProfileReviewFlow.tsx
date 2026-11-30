import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { CandidateEducation, CandidateExperience, CandidateProfile } from '../../types/candidate'
import { emptyEducation, emptyExperience } from '../../types/candidate'
import { useCandidateProfile } from '../../hooks/useCandidateProfile'
import { missingRequired, sectionOf, type SectionKey } from '../../utils/profileValidation'
import { defaultSectionOpen, profileSections, readSectionOpen, writeSectionOpen } from '../../utils/profileSections'
import { SummaryCard, SummaryRow } from '../molecules/SummaryCard'
import { ProfileIndex } from '../molecules/ProfileIndex'
import { ConfirmModal } from '../molecules/ConfirmModal'
import { Alerta } from '../molecules/Alerta'
import { Button } from '../atoms/Button'
import { Spinner } from '../atoms/Spinner'
import { Avatar } from '../atoms/Avatar'
import { PhotoEditor } from './PhotoEditor'
import { PasswordChangeForm } from './PasswordChangeForm'
import {
  EducationFields, ExperienceFields, PersonalFields, PreferencesFields, ProfessionFields, SkillsFields,
  jobTypeLabel, modalityLabel
} from './ProfileSectionFields'

type View =
  | { type: 'summary' }
  | { type: 'section'; key: 'personal' | 'profession' | 'skills' | 'preferences' }
  | { type: 'experience'; index: number | null }
  | { type: 'education'; index: number | null }
  | { type: 'photo' }
  | { type: 'password' }

type Removal = { kind: 'experience' | 'education'; index: number; label: string }

type ProfileReviewFlowProps = {
  mode: 'onboarding' | 'profile'
  seed?: (saved: CandidateProfile) => CandidateProfile
  onFinish?: () => void
  /** Page intro shown only on the summary (focused screens show just their own title) */
  header?: ReactNode
  /** Extra actions shown only on the summary */
  footer?: ReactNode
}

const sectionTitles = {
  personal: 'Seus dados',
  profession: 'Sua profissão',
  skills: 'Habilidades',
  preferences: 'Que tipo de vaga você procura?'
} as const

const period = (e: CandidateExperience) => {
  const end = e.current ? 'até hoje' : e.end
  return [e.start, end].filter(Boolean).join(' – ')
}
const isSmallScreen = () => typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches

const join = (...parts: string[]) => parts.map(p => p.trim()).filter(Boolean).join(' · ')

export function ProfileReviewFlow({ mode, seed, onFinish, header, footer }: ProfileReviewFlowProps) {
  const { profile, errors, status, message, save, clearFeedback, photoUrl, setPhotoUrl, matchingUpdated, reload } = useCandidateProfile(seed)
  const [flash, setFlash] = useState<string | null>(null)
  const [view, setView] = useState<View>({ type: 'summary' })
  const [working, setWorking] = useState<CandidateProfile | null>(null)
  const [item, setItem] = useState<CandidateExperience | CandidateEducation | null>(null)
  const [removal, setRemoval] = useState<Removal | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Collapsible summary cards: what the person chose in this tab wins over the default.
  const [smallScreen] = useState(isSmallScreen)
  const [openChoice, setOpenChoice] = useState<Partial<Record<SectionKey, boolean>>>({})

  useEffect(() => {
    window.scrollTo({ top: 0 })
    headingRef.current?.focus()
  }, [view])

  if (status === 'error' && !profile) {
    return (
      <div className="space-y-6">
        {header}
        <div role="alert" className="rounded-3xl border-2 border-red-700 bg-red-50 p-6 space-y-4">
          <p className="text-xl text-red-900">{message || 'Não conseguimos carregar seu perfil.'}</p>
          <Button variant="primary" className="w-full md:w-auto" onClick={reload}>Tentar de novo</Button>
        </div>
      </div>
    )
  }
  if (status === 'loading' || !profile) {
    return (
      <div className="flex items-center gap-4 text-xl" role="status">
        <Spinner /> Carregando seu perfil…
      </div>
    )
  }

  const missing = missingRequired(profile)
  const missingIn = (key: SectionKey) => missing.some(m => sectionOf(m.field) === key)
  const sections = profileSections(profile)
  const statusOf = (key: SectionKey) => sections.find(s => s.key === key)!
  // The review exists to check every answer, so there nothing starts closed.
  const isOpen = (key: SectionKey) =>
    openChoice[key] ?? readSectionOpen(mode, key) ?? (mode === 'onboarding' || defaultSectionOpen(statusOf(key).complete, smallScreen))
  const setOpen = (key: SectionKey, value: boolean) => {
    writeSectionOpen(mode, key, value)
    setOpenChoice(prev => ({ ...prev, [key]: value }))
  }
  /** Props shared by the six indexed cards (anchor, status chip, open/close). */
  const cardProps = (key: SectionKey) => ({
    anchor: statusOf(key).anchor,
    complete: statusOf(key).complete,
    open: isOpen(key),
    onToggle: () => setOpen(key, !isOpen(key))
  })

  const open = (next: View) => {
    clearFeedback()
    setFlash(null)
    setWorking(profile)
    // Back on the summary, the card that was just edited stays open to show the change.
    const edited: SectionKey | null =
      next.type === 'section' ? next.key
      : next.type === 'experience' ? 'experiences'
      : next.type === 'education' ? 'education'
      : next.type === 'photo' ? 'personal'
      : null
    if (edited) setOpen(edited, true)
    if (next.type === 'experience') setItem(next.index === null ? emptyExperience() : profile.experiences[next.index])
    if (next.type === 'education') setItem(next.index === null ? emptyEducation() : profile.education[next.index])
    setView(next)
  }

  const isDirty = () => {
    if (view.type === 'section') return JSON.stringify(working) !== JSON.stringify(profile)
    if (view.type === 'experience') return JSON.stringify(item) !== JSON.stringify(view.index === null ? emptyExperience() : profile.experiences[view.index])
    if (view.type === 'education') return JSON.stringify(item) !== JSON.stringify(view.index === null ? emptyEducation() : profile.education[view.index])
    return false
  }

  const backToSummary = () => {
    setConfirmDiscard(false)
    setView({ type: 'summary' })
  }

  const cancel = () => (isDirty() ? setConfirmDiscard(true) : backToSummary())

  const saveCurrent = async () => {
    let next: CandidateProfile = profile
    if (view.type === 'section' && working) next = working
    if (view.type === 'experience' && item) {
      const exp = item as CandidateExperience
      next = { ...profile, experiences: view.index === null ? [...profile.experiences, exp] : profile.experiences.map((e, i) => (i === view.index ? exp : e)) }
    }
    if (view.type === 'education' && item) {
      const edu = item as CandidateEducation
      next = { ...profile, education: view.index === null ? [...profile.education, edu] : profile.education.map((e, i) => (i === view.index ? edu : e)) }
    }
    if (await save(next)) setView({ type: 'summary' })
  }

  const confirmRemoval = async () => {
    if (!removal) return
    const next =
      removal.kind === 'experience'
        ? { ...profile, experiences: profile.experiences.filter((_, i) => i !== removal.index) }
        : { ...profile, education: profile.education.filter((_, i) => i !== removal.index) }
    setRemoval(null)
    await save(next)
  }

  const finish = async () => {
    if (await save(profile)) onFinish?.()
  }

  // ---------- Photo / password (own screens) ----------
  if (view.type === 'photo' || view.type === 'password') {
    const done = (msg: string) => {
      setFlash(msg)
      setView({ type: 'summary' })
    }
    return (
      <div className="space-y-8">
        <h1 ref={headingRef} tabIndex={-1} className="text-4xl md:text-5xl font-extrabold text-slate-900 focus:outline-none">
          {view.type === 'photo' ? 'Sua foto' : 'Trocar senha'}
        </h1>
        {view.type === 'photo' ? (
          <PhotoEditor name={profile.full_name} currentUrl={photoUrl}
            onSaved={url => { setPhotoUrl(url); done('Pronto, sua foto foi atualizada.') }}
            onRemoved={() => { setPhotoUrl(null); done('Sua foto foi removida.') }}
            onCancel={() => setView({ type: 'summary' })} />
        ) : (
          <PasswordChangeForm email={profile.email} onDone={() => done('Pronto, sua senha foi trocada. Use a nova senha no próximo acesso.')}
            onCancel={() => setView({ type: 'summary' })} />
        )}
      </div>
    )
  }

  // ---------- Focused editor (one thing per page) ----------
  if (view.type !== 'summary') {
    const title =
      view.type === 'section' ? sectionTitles[view.key]
      : view.type === 'experience' ? (view.index === null ? 'Nova experiência' : 'Alterar experiência')
      : view.index === null ? 'Nova formação' : 'Alterar formação'
    const expIndex = view.type === 'experience' ? view.index ?? profile.experiences.length : 0

    return (
      <div className="space-y-8">
        <h1 ref={headingRef} tabIndex={-1} className="text-4xl md:text-5xl font-extrabold text-slate-900 focus:outline-none">{title}</h1>
        <p className="text-xl text-slate-600">Nada muda no seu perfil até você tocar em <strong>Salvar</strong>.</p>
        {message && <Alerta live tipo="erro">{message}</Alerta>}

        <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 md:p-8">
          {view.type === 'section' && working && view.key === 'personal' && <PersonalFields value={working} onChange={setWorking} errors={errors} />}
          {view.type === 'section' && working && view.key === 'profession' && <ProfessionFields value={working} onChange={setWorking} errors={errors} />}
          {view.type === 'section' && working && view.key === 'skills' && <SkillsFields value={working} onChange={setWorking} errors={errors} />}
          {view.type === 'section' && working && view.key === 'preferences' && <PreferencesFields value={working} onChange={setWorking} errors={errors} />}
          {view.type === 'experience' && item && <ExperienceFields index={expIndex} value={item as CandidateExperience} onChange={setItem} errors={errors} />}
          {view.type === 'education' && item && <EducationFields index={0} value={item as CandidateEducation} onChange={setItem} />}
        </div>

        <div className="flex flex-col-reverse gap-4 md:flex-row md:justify-between">
          <Button type="button" variant="secondary" onClick={cancel}>Cancelar</Button>
          <Button type="button" variant="primary" onClick={saveCurrent} disabled={status === 'saving'}>
            {status === 'saving' ? 'Salvando...' : 'Salvar'}
          </Button>
        </div>

        <ConfirmModal
          open={confirmDiscard}
          tone="danger"
          title="Sair sem salvar?"
          message="O que você mudou nesta tela será perdido."
          confirmLabel="Sim, sair sem salvar"
          cancelLabel="Continuar editando"
          onConfirm={backToSummary}
          onCancel={() => setConfirmDiscard(false)}
        />
      </div>
    )
  }

  // ---------- Summary ("confira seu perfil") ----------
  return (
    <div className="space-y-8">
      {header}
      <h2 ref={headingRef} tabIndex={-1} className="sr-only">Resumo do perfil</h2>

      {status === 'saved' && (mode === 'profile' && matchingUpdated !== undefined ? (
        <Alerta live tipo="sucesso" titulo="Pronto, alterações salvas.">
          <p>
            {matchingUpdated
              ? 'Suas vagas sugeridas foram atualizadas com base no perfil novo.'
              : 'Suas vagas sugeridas serão atualizadas em alguns minutos.'}
          </p>
          <a href="/vagas" className="mt-2 inline-flex min-h-[48px] items-center rounded text-xl font-semibold text-primary underline underline-offset-4 hover:text-blue-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Ver vagas sugeridas
          </a>
        </Alerta>
      ) : (
        <Alerta live tipo="sucesso">Pronto, alterações salvas.</Alerta>
      ))}
      {flash && <Alerta live tipo="sucesso">{flash}</Alerta>}
      {message && <Alerta live tipo="erro">{message}</Alerta>}

      {missing.length === 0 ? (
        <Alerta tipo="sucesso" titulo="Seu perfil está completo">As empresas já podem encontrar você.</Alerta>
      ) : (
        <div className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-6 md:p-8 space-y-4" role="status">
          <p className="text-2xl font-bold text-slate-900">
            {missing.length === 1 ? 'Falta só 1 informação' : `Faltam ${missing.length} informações`} para seu perfil ficar completo
          </p>
          <ul className="space-y-2">
            {missing.map(m => (
              <li key={m.field} className="text-xl text-slate-800">• {m.message}</li>
            ))}
          </ul>
        </div>
      )}

      <ProfileIndex sections={sections} onGo={key => setOpen(key, true)} />

      <SummaryCard id="card-personal" title="Seus dados" {...cardProps('personal')} missing={missingIn('personal')} onEdit={() => open({ type: 'section', key: 'personal' })}>
        <div className="mb-4 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Avatar src={photoUrl} name={profile.full_name} size="lg" />
          <Button type="button" variant="secondary" onClick={() => open({ type: 'photo' })}>
            {photoUrl ? 'Alterar foto' : 'Adicionar foto'}
          </Button>
        </div>
        <dl>
          <SummaryRow label="Nome" value={profile.full_name} />
          <SummaryRow label="E-mail" value={profile.email} />
          <SummaryRow label="Telefone" value={profile.phone} />
          <SummaryRow label="Cidade" value={join(profile.city, profile.state)} />
          <SummaryRow label="Ano de nascimento" value={profile.birth_year ? String(profile.birth_year) : ''} />
        </dl>
      </SummaryCard>

      <SummaryCard id="card-profession" title="Sua profissão" {...cardProps('profession')} missing={missingIn('profession')} onEdit={() => open({ type: 'section', key: 'profession' })}>
        <dl>
          <SummaryRow label="Área ou profissão" value={profile.headline} />
          <SummaryRow label="Sobre você" value={profile.summary.length > 220 ? `${profile.summary.slice(0, 220)}…` : profile.summary} />
          <SummaryRow label="LinkedIn" value={profile.linkedin} />
        </dl>
      </SummaryCard>

      <SummaryCard id="card-exp" title="Experiências de trabalho" {...cardProps('experiences')} missing={missingIn('experiences')}>
        {profile.experiences.length === 0 && <p className="text-slate-600">Nenhuma experiência ainda.</p>}
        <ul className="space-y-4">
          {profile.experiences.map((e, i) => (
            <li key={i} className="flex flex-col gap-4 rounded-2xl bg-slate-50 p-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-bold text-slate-900">{e.role || 'Sem cargo informado'}</p>
                <p className="text-slate-700">{join(e.company, period(e))}</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button type="button" variant="secondary" aria-label={`Alterar ${e.role}`} onClick={() => open({ type: 'experience', index: i })}>Alterar</Button>
                <Button type="button" variant="secondary" aria-label={`Remover ${e.role}`}
                  onClick={() => setRemoval({ kind: 'experience', index: i, label: join(e.role, e.company) || `Experiência ${i + 1}` })}>
                  Remover
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <Button type="button" variant="secondary" className="mt-5 w-full" onClick={() => open({ type: 'experience', index: null })}>
          + Adicionar experiência
        </Button>
      </SummaryCard>

      <div className="space-y-3 pt-4">
        <h2 className="text-3xl font-bold text-slate-900">Quer completar mais?</h2>
        <p className="text-xl text-slate-700">Estas informações são opcionais, mas ajudam as empresas a conhecer você melhor.</p>
      </div>

      <SummaryCard id="card-edu" title="Formação" {...cardProps('education')} optional>
        {profile.education.length === 0 && <p className="text-slate-600">Nenhuma formação ainda.</p>}
        <ul className="space-y-4">
          {profile.education.map((e, i) => (
            <li key={i} className="flex flex-col gap-4 rounded-2xl bg-slate-50 p-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-bold text-slate-900">{e.course || 'Curso não informado'}</p>
                <p className="text-slate-700">{join(e.institution, e.end_year)}</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button type="button" variant="secondary" aria-label={`Alterar ${e.course}`} onClick={() => open({ type: 'education', index: i })}>Alterar</Button>
                <Button type="button" variant="secondary" aria-label={`Remover ${e.course}`}
                  onClick={() => setRemoval({ kind: 'education', index: i, label: join(e.course, e.institution) || `Formação ${i + 1}` })}>
                  Remover
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <Button type="button" variant="secondary" className="mt-5 w-full" onClick={() => open({ type: 'education', index: null })}>
          + Adicionar formação
        </Button>
      </SummaryCard>

      <SummaryCard id="card-skills" title="Habilidades" {...cardProps('skills')} optional onEdit={() => open({ type: 'section', key: 'skills' })}>
        {profile.skills.length === 0 ? (
          <p className="text-slate-600">Nenhuma habilidade ainda.</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {profile.skills.map(s => <li key={s} className="rounded-full bg-slate-100 px-5 py-2">{s}</li>)}
          </ul>
        )}
      </SummaryCard>

      <SummaryCard id="card-pref" title="Que tipo de vaga você procura?" {...cardProps('preferences')} optional onEdit={() => open({ type: 'section', key: 'preferences' })}>
        <dl>
          <SummaryRow label="Modalidade" value={modalityLabel[profile.preferences.modality] || 'Tanto faz'} />
          <SummaryRow label="Contratação" value={jobTypeLabel[profile.preferences.job_type] || 'Tanto faz'} />
          <SummaryRow label="Disponibilidade" value={profile.preferences.availability} />
        </dl>
      </SummaryCard>

      {mode === 'profile' && (
        <SummaryCard id="card-password" title="Senha de acesso" onEdit={() => open({ type: 'password' })} editLabel="Trocar senha">
          <p>Com a senha você entra direto, sem esperar o código por e-mail.</p>
        </SummaryCard>
      )}

      {mode === 'onboarding' && (
        <div className="flex flex-col-reverse gap-4 pt-4 md:flex-row md:justify-between">
          <Button type="button" variant="secondary" onClick={() => window.history.back()}>Voltar</Button>
          <Button type="button" variant="primary" onClick={finish} disabled={status === 'saving'}>
            {status === 'saving' ? 'Salvando...' : 'Concluir'}
          </Button>
        </div>
      )}

      {footer}

      <ConfirmModal
        open={removal !== null}
        tone="danger"
        title={removal?.kind === 'education' ? 'Remover esta formação?' : 'Remover esta experiência?'}
        message={removal ? `"${removal.label}" será removida do seu perfil.` : ''}
        confirmLabel="Sim, remover"
        cancelLabel="Não, manter"
        onConfirm={confirmRemoval}
        onCancel={() => setRemoval(null)}
      />
    </div>
  )
}
