import type { ReactNode } from 'react'
import { BarraProgresso } from '../components/molecules/BarraProgresso'
import { Button } from '../components/atoms/Button'
import { Heading } from '../components/atoms/Heading'
import { Dropdown } from '../components/molecules/Dropdown'
import { ProfileField, inputClass } from '../components/molecules/ProfileField'
import { CANDIDATE_JOB_TYPE_OPTIONS, CANDIDATE_MODALITY_OPTIONS } from '../components/organisms/ProfileSectionFields'
import { useFieldError } from '../hooks/useFieldError'
import { useRascunhoPerfil } from '../hooks/useRascunhoPerfil'
import { UFS } from '../types/candidate'
import type { Experiencia, Formacao, Perfil } from '../types/perfil'
import { toJobType } from '../utils/jobLabels'
import { experienceRoleField, validateWizardStep } from '../utils/wizardValidation'

/**
 * Manual onboarding, one topic per screen:
 * 1 nome · 2 contato e cidade · 3 experiências · 4 estudos · 5 habilidades · 6 preferências · 7 profissão e sobre você.
 * Only the name blocks "Continuar" (plus values the backend would refuse); the review lists what is still missing.
 */
const TOTAL = 7

type StepProps = {
  perfil: Perfil
  update: (patch: Partial<Perfil>) => void
  errorFor: (field: string) => string | undefined
  refFor: (field: string) => (el: HTMLInputElement | null) => void
}

export default function WizardPage() {
  const path = window.location.pathname
  const match = path.match(/\/comecar\/passo\/(\d+)/)
  const passo = Math.min(Math.max(match ? Number(match[1]) : 1, 1), TOTAL)
  const { rascunho, atualizarPerfil } = useRascunhoPerfil()
  const { errorFor, fail, clear, refFor } = useFieldError<string>()

  const update = (patch: Partial<Perfil>) => {
    clear()
    atualizarPerfil(patch)
  }

  const voltar = () => {
    window.location.href = passo > 1 ? `/comecar/passo/${passo - 1}` : '/comecar/metodo'
  }
  const continuar = () => {
    const error = validateWizardStep(passo, rascunho.perfil)
    if (error) return fail(error.field, error.message)
    window.location.href = passo < TOTAL ? `/comecar/passo/${passo + 1}` : '/comecar/revisao'
  }

  const props: StepProps = { perfil: rascunho.perfil, update, errorFor, refFor }
  const steps: Record<number, () => ReactNode> = {
    1: () => <StepNome {...props} />,
    2: () => <StepContato {...props} />,
    3: () => <StepExperiencias {...props} />,
    4: () => <StepFormacao {...props} />,
    5: () => <StepHabilidades {...props} />,
    6: () => <StepPreferencias {...props} />,
    7: () => <StepProfissao {...props} />
  }

  return (
    <main className="min-h-screen bg-surface p-4 md:p-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="sr-only">Preencher meu perfil</h1>
        <BarraProgresso passoAtual={passo} totalPassos={TOTAL} />
        <Heading className="sr-only">Passo {passo} de {TOTAL}</Heading>
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 md:p-8 mt-6">
          {steps[passo]()}
        </div>
        <div className="flex justify-between gap-4 mt-6">
          <Button type="button" variant="secondary" onClick={voltar}>Voltar</Button>
          <Button type="button" variant="primary" onClick={continuar}>Continuar</Button>
        </div>
      </div>
    </main>
  )
}

function StepTitle({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="space-y-2 mb-6">
      <h3 className="text-3xl md:text-4xl font-extrabold text-slate-900">{title}</h3>
      {intro && <p className="text-xl text-slate-700 leading-relaxed">{intro}</p>}
    </div>
  )
}

function StepNome({ perfil, update, errorFor, refFor }: StepProps) {
  const dados = perfil.dadosBasicos
  return (
    <div>
      <StepTitle title="Como você se chama?" intro="Escreva seu nome do jeito que quer que as empresas vejam." />
      <ProfileField id="nome" label="Nome completo" required error={errorFor('nome')}>
        {a => (
          <input {...a} ref={refFor('nome')} autoComplete="name" className={inputClass(errorFor('nome'))} value={dados.nomeCompleto ?? ''}
            onChange={e => update({ dadosBasicos: { ...dados, nomeCompleto: e.target.value } })} />
        )}
      </ProfileField>
    </div>
  )
}

function StepContato({ perfil, update, errorFor, refFor }: StepProps) {
  const dados = perfil.dadosBasicos
  const set = (patch: Partial<Perfil['dadosBasicos']>) => update({ dadosBasicos: { ...dados, ...patch } })
  return (
    <div>
      <StepTitle title="Onde você mora e como falar com você" intro="As empresas usam estes dados para entrar em contato. Se preferir, complete depois." />
      <div className="space-y-6">
        <ProfileField id="telefone" label="Telefone com DDD" hideRequirement hint="Exemplo: (11) 98765-4321" error={errorFor('telefone')}>
          {a => (
            <input {...a} ref={refFor('telefone')} type="tel" inputMode="tel" autoComplete="tel" className={inputClass(errorFor('telefone'))}
              value={dados.telefone ?? ''} onChange={e => set({ telefone: e.target.value })} />
          )}
        </ProfileField>
        <div className="grid gap-6 md:grid-cols-[2fr_1fr]">
          <ProfileField id="cidade" label="Cidade" hideRequirement>
            {a => <input {...a} autoComplete="address-level2" className={inputClass()} value={dados.cidade ?? ''} onChange={e => set({ cidade: e.target.value })} />}
          </ProfileField>
          <ProfileField id="estado" label="Estado" hideRequirement>
            {a => (
              <Dropdown {...a} placeholder="Escolha" value={(dados.estado ?? '').toUpperCase()} onChange={v => set({ estado: v })}
                options={UFS.map(uf => ({ value: uf, label: uf }))} />
            )}
          </ProfileField>
        </div>
      </div>
    </div>
  )
}

const blankExperience = (): Experiencia => ({ cargo: '', empresa: '', inicio: '', fim: '', atual: false })
const blankEducation = (): Formacao => ({ curso: '', instituicao: '', anoConclusao: '' })

function StepExperiencias({ perfil, update, errorFor, refFor }: StepProps) {
  // An empty list still shows one card, so the person can start typing right away.
  const items = perfil.experiencias.length ? perfil.experiencias : [blankExperience()]
  const setItem = (i: number, patch: Partial<Experiencia>) =>
    update({ experiencias: items.map((e, j) => (j === i ? { ...e, ...patch } : e)) })
  return (
    <div>
      <StepTitle title="Onde você já trabalhou?" intro="Comece pela mais recente. Vale emprego, trabalho por conta própria ou voluntário." />
      <div className="space-y-6">
        {items.map((exp, i) => {
          const roleField = experienceRoleField(i)
          return (
            <fieldset key={i} className="rounded-2xl border-2 border-slate-200 p-5 md:p-6 space-y-6">
              <legend className="px-2 text-xl font-bold text-slate-900">Experiência {i + 1}</legend>
              <ProfileField id={roleField} label="Cargo ou função" required error={errorFor(roleField)}>
                {a => <input {...a} ref={refFor(roleField)} className={inputClass(errorFor(roleField))} value={exp.cargo ?? ''} onChange={e => setItem(i, { cargo: e.target.value })} />}
              </ProfileField>
              <ProfileField id={`exp-${i}-company`} label="Empresa ou lugar">
                {a => <input {...a} className={inputClass()} value={exp.empresa ?? ''} onChange={e => setItem(i, { empresa: e.target.value })} />}
              </ProfileField>
              <div className="grid gap-6 md:grid-cols-2">
                <ProfileField id={`exp-${i}-start`} label="Início" hint="Ano ou mês/ano">
                  {a => <input {...a} className={inputClass()} placeholder="1998" value={exp.inicio ?? ''} onChange={e => setItem(i, { inicio: e.target.value })} />}
                </ProfileField>
                {!exp.atual && (
                  <ProfileField id={`exp-${i}-end`} label="Fim" hint="Ano ou mês/ano">
                    {a => <input {...a} className={inputClass()} placeholder="2015" value={exp.fim ?? ''} onChange={e => setItem(i, { fim: e.target.value })} />}
                  </ProfileField>
                )}
              </div>
              <label className="flex items-center gap-4 text-xl min-h-[48px] cursor-pointer">
                <input type="checkbox" className="h-7 w-7 accent-primary" checked={Boolean(exp.atual)}
                  onChange={e => setItem(i, { atual: e.target.checked, fim: e.target.checked ? '' : exp.fim })} />
                Trabalho aqui atualmente
              </label>
            </fieldset>
          )
        })}
        <Button type="button" variant="secondary" onClick={() => update({ experiencias: [...items, blankExperience()] })}>Adicionar outra</Button>
      </div>
    </div>
  )
}

function StepFormacao({ perfil, update }: StepProps) {
  const items = perfil.formacao.length ? perfil.formacao : [blankEducation()]
  const setItem = (i: number, patch: Partial<Formacao>) =>
    update({ formacao: items.map((f, j) => (j === i ? { ...f, ...patch } : f)) })
  return (
    <div>
      <StepTitle title="Seus estudos e cursos" intro="Vale escola, faculdade, curso técnico ou curso livre. Se não quiser informar agora, toque em Continuar." />
      <div className="space-y-6">
        {items.map((f, i) => (
          <fieldset key={i} className="rounded-2xl border-2 border-slate-200 p-5 md:p-6 space-y-6">
            <legend className="px-2 text-xl font-bold text-slate-900">Estudo {i + 1}</legend>
            <ProfileField id={`edu-${i}-course`} label="Curso">
              {a => <input {...a} className={inputClass()} value={f.curso ?? ''} onChange={e => setItem(i, { curso: e.target.value })} />}
            </ProfileField>
            <ProfileField id={`edu-${i}-inst`} label="Escola ou instituição">
              {a => <input {...a} className={inputClass()} value={f.instituicao ?? ''} onChange={e => setItem(i, { instituicao: e.target.value })} />}
            </ProfileField>
            <ProfileField id={`edu-${i}-year`} label="Ano de conclusão">
              {a => <input {...a} inputMode="numeric" className={inputClass()} value={f.anoConclusao ?? ''} onChange={e => setItem(i, { anoConclusao: e.target.value })} />}
            </ProfileField>
          </fieldset>
        ))}
        <Button type="button" variant="secondary" onClick={() => update({ formacao: [...items, blankEducation()] })}>Adicionar outra</Button>
      </div>
    </div>
  )
}

const SKILL_SUGGESTIONS = ['Comunicação', 'Liderança', 'Atendimento', 'Organização', 'Trabalho em equipe', 'Pontualidade', 'Vendas', 'Informática básica']

function StepHabilidades({ perfil, update }: StepProps) {
  const toggle = (h: string) => {
    const set = new Set(perfil.habilidades)
    if (set.has(h)) set.delete(h)
    else set.add(h)
    update({ habilidades: Array.from(set) })
  }
  return (
    <div>
      <StepTitle title="O que você faz bem?" intro="Toque nas habilidades que combinam com você. Dá para escolher várias e incluir outras na revisão." />
      <div role="group" aria-label="Habilidades" className="flex flex-wrap gap-3">
        {SKILL_SUGGESTIONS.map(s => {
          const on = perfil.habilidades.includes(s)
          return (
            <Button key={s} type="button" aria-pressed={on} variant={on ? 'primary' : 'secondary'} onClick={() => toggle(s)}>
              {s}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

function StepPreferencias({ perfil, update }: StepProps) {
  const prefs = perfil.preferencias ?? {}
  const set = (patch: Partial<Perfil['preferencias']>) => update({ preferencias: { ...prefs, ...patch } })
  return (
    <div>
      <StepTitle title="Que tipo de trabalho você procura?" intro="Tudo aqui é opcional. Se não fizer diferença, deixe “Tanto faz”." />
      <div className="space-y-6">
        <ProfileField id="modalidade" label="Modalidade">
          {a => <Dropdown {...a} value={prefs.modalidade ?? ''} onChange={v => set({ modalidade: v })} options={CANDIDATE_MODALITY_OPTIONS} />}
        </ProfileField>
        <ProfileField id="tipo-vaga" label="Tipo de contratação">
          {a => <Dropdown {...a} value={toJobType(prefs.tipoVaga)} onChange={v => set({ tipoVaga: v })} options={CANDIDATE_JOB_TYPE_OPTIONS} />}
        </ProfileField>
        <ProfileField id="disponibilidade" label="Disponibilidade" hint='Exemplo: "manhãs", "meio período", "fins de semana".'>
          {a => <input {...a} className={inputClass()} value={prefs.disponibilidade ?? ''} onChange={e => set({ disponibilidade: e.target.value })} />}
        </ProfileField>
        <ProfileField id="localidade" label="Onde gostaria de trabalhar" hint='Exemplo: "Campinas - SP" ou "perto de casa".'>
          {a => <input {...a} className={inputClass()} value={prefs.localidade ?? ''} onChange={e => set({ localidade: e.target.value })} />}
        </ProfileField>
      </div>
    </div>
  )
}

function StepProfissao({ perfil, update }: StepProps) {
  // Suggest the most recent role; the person can change it.
  const profissao = perfil.profissao ?? perfil.experiencias[0]?.cargo ?? ''
  return (
    <div>
      <StepTitle title="Para terminar: sua profissão e um pouco sobre você" intro="Isso aparece no topo do seu perfil para as empresas." />
      <div className="space-y-6">
        <ProfileField id="profissao" label="Área ou profissão" hideRequirement hint='Em poucas palavras. Exemplo: "Contadora" ou "Eletricista predial".'>
          {a => <input {...a} className={inputClass()} value={profissao} onChange={e => update({ profissao: e.target.value })} />}
        </ProfileField>
        <ProfileField id="sobre" label="Sobre você" hint="Conte sua trajetória do seu jeito: o que fez, do que gosta, o que procura.">
          {a => <textarea {...a} className={`${inputClass()} min-h-[180px]`} value={perfil.sobreMim ?? ''} onChange={e => update({ sobreMim: e.target.value })} />}
        </ProfileField>
      </div>
    </div>
  )
}
