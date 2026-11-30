/**
 * Building blocks of the interview script editor (CS-1035): labelled fields that show the
 * error of their path (422 `details` or client validation), and the block/question cards.
 */
import { useState, type ReactNode } from 'react'
import type { Persona, ScriptBlock, ScriptQuestion } from '../../types/interviewScript'
import { PROFILE_SECTIONS } from '../../types/interviewScript'
import { MAX_FOLLOWUPS, linesToList, listToLines } from '../../utils/scriptEditor'
import { SpeechRateInput } from '../molecules/SpeechRateInput'
import type { VoiceProfile } from '../../services/adminApi'

/** DOM id of the input for an error path (the summary focuses it). */
export const fieldId = (path: string) => `campo-${path.replace(/[^a-zA-Z0-9]+/g, '-').replace(/-+$/, '')}`

export type Errors = Record<string, string>

const inputClass = (error?: string) =>
  `min-h-[48px] w-full rounded-xl border bg-white px-3 py-2.5 text-base text-slate-900 focus:outline-none focus:ring-4 focus:ring-primary/30 disabled:bg-slate-50 disabled:text-slate-700 ${
    error ? 'border-red-600' : 'border-slate-300'
  }`

type FieldProps = { path: string; label: string; hint?: string; errors: Errors; children: (props: { id: string; className: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }

function Field({ path, label, hint, errors, children }: FieldProps) {
  const id = fieldId(path)
  const error = errors[path]
  const describedBy = [hint ? `${id}-dica` : '', error ? `${id}-erro` : ''].filter(Boolean).join(' ') || undefined
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-base font-semibold text-slate-800">
        {label}
      </label>
      {hint && (
        <p id={`${id}-dica`} className="text-lg text-slate-600">
          {hint}
        </p>
      )}
      {children({ id, className: inputClass(error), ...(error ? { 'aria-invalid': true as const } : {}), 'aria-describedby': describedBy })}
      {error && (
        <p id={`${id}-erro`} className="text-lg font-semibold text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}

type TextProps = { path: string; label: string; hint?: string; errors: Errors; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }

export function TextField({ rows, value, onChange, placeholder, ...field }: TextProps) {
  return (
    <Field {...field}>
      {p =>
        rows ? (
          <textarea {...p} rows={rows} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
        ) : (
          <input {...p} type="text" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
        )
      }
    </Field>
  )
}

/** string[] edited as "one item per line". Keeps the raw text while typing (blank lines). */
export function ListField({ value, onChange, ...field }: Omit<TextProps, 'value' | 'onChange' | 'rows'> & { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(listToLines(value))
  const [last, setLast] = useState(value)
  if (value !== last && listToLines(value) !== listToLines(linesToList(text))) {
    setLast(value)
    setText(listToLines(value))
  }
  return (
    <Field {...field} hint={field.hint ?? 'Um item por linha.'}>
      {p => (
        <textarea
          {...p}
          rows={Math.max(2, Math.min(6, text.split('\n').length + 1))}
          value={text}
          onChange={e => {
            setText(e.target.value)
            const list = linesToList(e.target.value)
            setLast(list)
            onChange(list)
          }}
        />
      )}
    </Field>
  )
}

function NumberField({ value, onChange, min, max, step, ...field }: Omit<TextProps, 'value' | 'onChange'> & { value: number; onChange: (v: number) => void; min: number; max: number; step: number }) {
  return (
    <Field {...field}>
      {p => (
        <input
          {...p}
          className={`${p.className} max-w-[8rem]`}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : ''}
          onChange={e => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
        />
      )}
    </Field>
  )
}

export function Toggle({ label, checked, onChange, id }: { label: string; checked: boolean; onChange: (v: boolean) => void; id?: string }) {
  return (
    <label className="inline-flex min-h-[48px] items-center gap-2 text-base font-semibold text-slate-800 cursor-pointer">
      <input id={id} type="checkbox" className="h-5 w-5 accent-primary" checked={checked} onChange={e => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

const iconButton =
  'inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg border border-slate-300 bg-white px-2 text-base font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40'

type MoveProps = { what: string; index: number; count: number; onMove: (delta: number) => void; onRemove: () => void; readOnly: boolean }

function MoveRemove({ what, index, count, onMove, onRemove, readOnly }: MoveProps) {
  if (readOnly) return null
  return (
    <div className="flex items-center gap-1">
      <button type="button" className={iconButton} disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Subir ${what}`} title="Subir">
        ↑
      </button>
      <button type="button" className={iconButton} disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Descer ${what}`} title="Descer">
        ↓
      </button>
      <button type="button" className={`${iconButton} text-red-700 border-red-200 hover:bg-red-50`} onClick={onRemove} aria-label={`Remover ${what}`}>
        Remover
      </button>
    </div>
  )
}

/**
 * `persona.voice` is the id of a voice profile ("" = the voice active in IA e voz).
 * `profiles` null = still loading or failed (`profilesError`): the current value stays selectable.
 */
function VoiceSelect({ value, onChange, errors, profiles, profilesError }: { value: string; onChange: (v: string) => void; errors: Errors; profiles: VoiceProfile[] | null; profilesError?: string }) {
  const active = profiles?.find(p => p.active)
  const known = !value || profiles?.some(p => p.id === value)
  const hint = profilesError
    ? `Não foi possível carregar as vozes (${profilesError}).`
    : 'Cadastre e ouça as vozes em IA e voz. "Voz ativa do sistema" acompanha a voz marcada como em uso lá.'
  return (
    <Field path="persona.voice" label="Voz da entrevistadora" hint={hint} errors={errors}>
      {p => (
        <select {...p} value={value} onChange={e => onChange(e.target.value)}>
          <option value="">{active ? `Voz ativa do sistema (hoje: ${active.name})` : 'Voz ativa do sistema'}</option>
          {profiles?.map(v => (
            <option key={v.id} value={v.id}>
              {v.name}
              {v.active ? ' (em uso no sistema)' : ''}
            </option>
          ))}
          {!known && <option value={value}>{profiles ? `Voz removida ou desconhecida (${value})` : `Voz ${value}`}</option>}
        </select>
      )}
    </Field>
  )
}

type PersonaFieldsProps = { persona: Persona; onChange: (p: Persona) => void; errors: Errors; voiceProfiles?: VoiceProfile[] | null; voiceProfilesError?: string; readOnly?: boolean }

export function PersonaFields({ persona, onChange, errors, voiceProfiles = null, voiceProfilesError, readOnly }: PersonaFieldsProps) {
  const set = <K extends keyof Persona>(key: K) => (v: Persona[K]) => onChange({ ...persona, [key]: v })
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <TextField path="persona.agent_name" label="Nome da entrevistadora" errors={errors} value={persona.agent_name} onChange={set('agent_name')} />
      <TextField path="persona.tone" label="Tom de voz" hint="Como ela fala. A IA usa este tom ao criar perguntas extras. Ex.: acolhedor, simples, respeitoso." errors={errors} value={persona.tone} onChange={set('tone')} />
      <div className="md:col-span-2">
        <TextField path="persona.greeting" label="Saudação (primeira fala)" rows={3} errors={errors} value={persona.greeting} onChange={set('greeting')} />
      </div>
      <div className="md:col-span-2">
        <TextField path="persona.closing" label="Despedida (última fala)" rows={2} errors={errors} value={persona.closing} onChange={set('closing')} />
      </div>
      <VoiceSelect value={persona.voice} onChange={set('voice')} errors={errors} profiles={voiceProfiles} profilesError={voiceProfilesError} />
      <Field path="persona.speech_rate" label="Velocidade da fala" hint="Para pessoas 60+, um pouco mais devagar (0,9×) costuma ajudar." errors={errors}>
        {p => <SpeechRateInput id={p.id} aria-invalid={p['aria-invalid']} aria-describedby={p['aria-describedby']} value={persona.speech_rate} onChange={set('speech_rate')} disabled={readOnly} />}
      </Field>
    </div>
  )
}

type QuestionCardProps = {
  question: ScriptQuestion
  path: string
  index: number
  count: number
  open: boolean
  onToggle: () => void
  onChange: (q: ScriptQuestion) => void
  onMove: (delta: number) => void
  onRemove: () => void
  errors: Errors
  readOnly: boolean
}

export function QuestionCard({ question: q, path, index, count, open, onToggle, onChange, onMove, onRemove, errors, readOnly }: QuestionCardProps) {
  const set = <K extends keyof ScriptQuestion>(key: K) => (v: ScriptQuestion[K]) => onChange({ ...q, [key]: v })
  const hasError = Object.keys(errors).some(p => p.startsWith(`${path}.`))
  const what = `pergunta ${index + 1}`
  const panelId = `${fieldId(path)}-detalhes`
  return (
    <li className={`rounded-xl border ${hasError ? 'border-red-400' : 'border-slate-200'} ${q.enabled ? 'bg-white' : 'bg-slate-50'}`}>
      <div className="flex flex-col gap-2 p-3 md:flex-row md:items-start">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex flex-1 min-w-0 items-start gap-3 rounded-lg p-1 text-left focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer"
        >
          <span className="mt-0.5 inline-flex h-7 w-7 flex-none items-center justify-center rounded-full bg-slate-100 text-lg font-bold text-slate-700">{index + 1}</span>
          <span className="min-w-0">
            <span className={`block text-base font-semibold ${q.text.trim() ? 'text-slate-900' : 'italic text-slate-500'}`}>{q.text.trim() || 'Pergunta sem texto'}</span>
            <span className="mt-1 flex flex-wrap gap-1.5 text-base font-bold">
              {!q.enabled && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-slate-700">desativada</span>}
              {q.required && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-blue-900">obrigatória</span>}
              {q.condition.trim() && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-violet-900">com condição</span>}
              {hasError && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-800">tem campo para corrigir</span>}
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">{open ? 'fechar' : readOnly ? 'ver detalhes' : 'editar'}</span>
            </span>
          </span>
        </button>
        <MoveRemove what={what} index={index} count={count} onMove={onMove} onRemove={onRemove} readOnly={readOnly} />
      </div>
      {open && (
        <fieldset id={panelId} disabled={readOnly} className="grid min-w-0 gap-4 border-t border-slate-200 p-4 md:grid-cols-2">
          <legend className="sr-only">Detalhes da {what}</legend>
          <div className="md:col-span-2">
            <TextField path={`${path}.text`} label="Pergunta (é falada e mostrada na tela)" rows={2} errors={errors} value={q.text} onChange={set('text')} />
          </div>
          <div className="md:col-span-2">
            <TextField path={`${path}.goal`} label="Objetivo" hint="O que queremos descobrir com esta pergunta. A IA usa isso para avaliar a resposta." rows={2} errors={errors} value={q.goal} onChange={set('goal')} />
          </div>
          <ListField path={`${path}.sufficiency_criteria`} label="A resposta está boa quando…" errors={errors} value={q.sufficiency_criteria} onChange={set('sufficiency_criteria')} />
          <ListField path={`${path}.followup_hints`} label="Sugestões de pergunta extra" errors={errors} value={q.followup_hints} onChange={set('followup_hints')} />
          <ListField path={`${path}.good_examples`} label="Exemplos de boa resposta" errors={errors} value={q.good_examples} onChange={set('good_examples')} />
          <ListField path={`${path}.profile_fields`} label="Campos do perfil preenchidos" hint="Um por linha. Ex.: experiences[].description" errors={errors} value={q.profile_fields} onChange={set('profile_fields')} />
          <TextField path={`${path}.condition`} label="Condição (opcional)" hint='Ex.: "só se já liderou pessoas". Vazio = sempre pergunta.' errors={errors} value={q.condition} onChange={set('condition')} />
          <NumberField path={`${path}.max_followups`} label="Máximo de perguntas extras" hint={`De 0 a ${MAX_FOLLOWUPS}.`} errors={errors} value={q.max_followups} onChange={set('max_followups')} min={0} max={MAX_FOLLOWUPS} step={1} />
          <TextField path={`${path}.id`} label="Identificador" hint="Usado nas respostas gravadas. Evite mudar depois de publicado." errors={errors} value={q.id} onChange={set('id')} />
          <div className="flex flex-wrap items-end gap-x-6">
            <Toggle id={fieldId(`${path}.enabled`)} label="Pergunta ativa" checked={q.enabled} onChange={set('enabled')} />
            <Toggle label="Obrigatória (não pode pular)" checked={q.required} onChange={set('required')} />
            {errors[`${path}.enabled`] && <p className="w-full text-lg font-semibold text-red-700">{errors[`${path}.enabled`]}</p>}
          </div>
        </fieldset>
      )}
    </li>
  )
}

type BlockCardProps = {
  block: ScriptBlock
  index: number
  count: number
  errors: Errors
  readOnly: boolean
  openQuestions: Set<string>
  questionKey: (q: ScriptQuestion) => string
  onToggleQuestion: (key: string) => void
  onChange: (b: ScriptBlock) => void
  onMove: (delta: number) => void
  onRemove: () => void
  onAddQuestion: () => void
  onMoveQuestion: (qi: number, delta: number) => void
  onRemoveQuestion: (qi: number) => void
}

export function BlockCard(props: BlockCardProps) {
  const { block: b, index, count, errors, readOnly, onChange } = props
  const path = `blocks[${index}]`
  const set = <K extends keyof ScriptBlock>(key: K) => (v: ScriptBlock[K]) => onChange({ ...b, [key]: v })
  const titleId = `${fieldId(path)}-titulo`
  return (
    <section aria-labelledby={titleId} className={`rounded-2xl border-2 ${b.enabled ? 'border-slate-200 bg-white' : 'border-dashed border-slate-300 bg-slate-50'} p-4 md:p-5`}>
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <h3 id={titleId} className="flex-1 text-xl font-bold text-slate-900">
          Bloco {index + 1}: {b.title.trim() || 'sem título'}
          {!b.enabled && <span className="ml-2 align-middle rounded-full bg-slate-200 px-2 py-0.5 text-base font-bold text-slate-700">desativado</span>}
        </h3>
        <MoveRemove what={`bloco ${index + 1}`} index={index} count={count} onMove={props.onMove} onRemove={props.onRemove} readOnly={readOnly} />
      </div>
      <fieldset disabled={readOnly} className="min-w-0">
      <legend className="sr-only">Dados do bloco {index + 1}</legend>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
        <TextField path={`${path}.title`} label="Título do bloco" hint="A entrevistadora anuncia o bloco por este título." errors={errors} value={b.title} onChange={set('title')} />
        </div>
        <Field path={`${path}.profile_section`} label="Parte do currículo" errors={errors}>
          {p => (
            <select {...p} value={b.profile_section} onChange={e => set('profile_section')(e.target.value as ScriptBlock['profile_section'])}>
              {PROFILE_SECTIONS.map(s => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <TextField path={`${path}.id`} label="Identificador" errors={errors} value={b.id} onChange={set('id')} />
      </div>
      <Toggle label="Bloco ativo" checked={b.enabled} onChange={set('enabled')} />
      </fieldset>
      {errors[`${path}.questions`] && <p className="text-lg font-semibold text-red-700">{errors[`${path}.questions`]}</p>}
      <ol className="mt-3 flex flex-col gap-2" aria-label={`Perguntas do bloco ${index + 1}`}>
        {b.questions.map((q, qi) => {
          const key = props.questionKey(q)
          return (
            <QuestionCard
              key={key}
              question={q}
              path={`${path}.questions[${qi}]`}
              index={qi}
              count={b.questions.length}
              open={props.openQuestions.has(key)}
              onToggle={() => props.onToggleQuestion(key)}
              onChange={nq => onChange({ ...b, questions: b.questions.map((x, i) => (i === qi ? nq : x)) })}
              onMove={d => props.onMoveQuestion(qi, d)}
              onRemove={() => props.onRemoveQuestion(qi)}
              errors={errors}
              readOnly={readOnly}
            />
          )
        })}
      </ol>
      {b.questions.length === 0 && <p className="mt-2 text-base text-slate-600">Este bloco ainda não tem perguntas.</p>}
      {!readOnly && (
        <button
          type="button"
          onClick={props.onAddQuestion}
          className="mt-3 inline-flex min-h-[48px] items-center rounded-xl border border-dashed border-primary px-4 text-base font-semibold text-primary-dark hover:bg-primary/5 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer"
        >
          + Adicionar pergunta neste bloco
        </button>
      )}
    </section>
  )
}
