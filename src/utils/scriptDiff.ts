/**
 * Difference between two versions of the interview script (CS-1065), written for people:
 * what changed in the interviewer, which blocks/questions were added, removed or changed
 * (each changed field with before/after) and what moved. Blocks and questions are matched by
 * their `id`, so a renamed question is "changed", not "removed + added".
 */
import type { InterviewScript, Persona, ScriptBlock, ScriptQuestion } from '../types/interviewScript'
import { PROFILE_SECTIONS } from '../types/interviewScript'

export type FieldChange = { label: string; before: string; after: string }
export type QuestionDiff =
  | { kind: 'added'; id: string; text: string }
  | { kind: 'removed'; id: string; text: string }
  | { kind: 'changed'; id: string; text: string; changes: FieldChange[]; moved?: { from: number; to: number } }
export type BlockDiff =
  | { kind: 'added'; id: string; title: string; questions: string[] }
  | { kind: 'removed'; id: string; title: string; questions: string[] }
  | { kind: 'changed'; id: string; title: string; changes: FieldChange[]; questions: QuestionDiff[]; moved?: { from: number; to: number } }
export type ScriptDiff = { general: FieldChange[]; blocks: BlockDiff[]; empty: boolean }

type Pick2 = Pick<InterviewScript, 'name' | 'persona' | 'blocks'>

const yesNo = (v: boolean) => (v ? 'sim' : 'não')
const list = (xs: string[]) => (xs.length ? xs.join('\n') : '(vazio)')
const text = (s: string) => (s.trim() ? s.trim() : '(vazio)')
const rate = (n: number) => (n === 0 || n === 1 ? 'normal (1×)' : `${String(n).replace('.', ',')}×`)
const section = (v: string) => PROFILE_SECTIONS.find(s => s.value === v)?.label ?? v

function field<T>(label: string, a: T, b: T, show: (v: T) => string): FieldChange[] {
  const before = show(a)
  const after = show(b)
  return before === after ? [] : [{ label, before, after }]
}

function personaChanges(a: Persona, b: Persona): FieldChange[] {
  return [
    ...field('Nome da entrevistadora', a.agent_name, b.agent_name, text),
    ...field('Tom', a.tone, b.tone, text),
    ...field('Saudação (primeira fala)', a.greeting, b.greeting, text),
    ...field('Despedida (última fala)', a.closing, b.closing, text),
    ...field('Voz da entrevistadora', a.voice, b.voice, v => (v ? v : 'voz ativa do sistema')),
    ...field('Velocidade da fala', a.speech_rate, b.speech_rate, rate)
  ]
}

function questionChanges(a: ScriptQuestion, b: ScriptQuestion): FieldChange[] {
  return [
    ...field('Pergunta', a.text, b.text, text),
    ...field('Objetivo', a.goal, b.goal, text),
    ...field('Ativa', a.enabled, b.enabled, yesNo),
    ...field('Obrigatória', a.required, b.required, yesNo),
    ...field('Máximo de perguntas extras', a.max_followups, b.max_followups, String),
    ...field('Critérios de resposta suficiente', a.sufficiency_criteria, b.sufficiency_criteria, list),
    ...field('Sugestões de pergunta extra', a.followup_hints, b.followup_hints, list),
    ...field('Exemplos de boa resposta', a.good_examples, b.good_examples, list),
    ...field('Campos do perfil', a.profile_fields, b.profile_fields, list),
    ...field('Condição', a.condition, b.condition, text)
  ]
}

function blockDiff(a: ScriptBlock, b: ScriptBlock, from: number, to: number, movedBlock: boolean): BlockDiff | null {
  const changes = [
    ...field('Título do bloco', a.title, b.title, text),
    ...field('Parte do currículo', a.profile_section, b.profile_section, section),
    ...field('Bloco ativo', a.enabled, b.enabled, yesNo)
  ]
  const oldQ = new Map(a.questions.map((q, i) => [q.id, { q, i }]))
  const newIds = new Set(b.questions.map(q => q.id))
  const questions: QuestionDiff[] = []
  // Relative order: a question "moved" only if its position among the kept questions changed.
  const keptOld = a.questions.filter(q => newIds.has(q.id)).map(q => q.id)
  const keptNew = b.questions.filter(q => oldQ.has(q.id)).map(q => q.id)
  for (const [i, q] of b.questions.entries()) {
    const old = oldQ.get(q.id)
    if (!old) {
      questions.push({ kind: 'added', id: q.id, text: q.text })
      continue
    }
    const ch = questionChanges(old.q, q)
    const moved = keptOld.indexOf(q.id) !== keptNew.indexOf(q.id)
    if (ch.length || moved) questions.push({ kind: 'changed', id: q.id, text: q.text, changes: ch, ...(moved ? { moved: { from: old.i + 1, to: i + 1 } } : {}) })
  }
  for (const q of a.questions) if (!newIds.has(q.id)) questions.push({ kind: 'removed', id: q.id, text: q.text })
  if (!changes.length && !questions.length && !movedBlock) return null
  return { kind: 'changed', id: b.id, title: b.title, changes, questions, ...(movedBlock ? { moved: { from: from + 1, to: to + 1 } } : {}) }
}

/** What changed from `before` (older) to `after` (newer). */
export function diffScripts(before: Pick2, after: Pick2): ScriptDiff {
  const general = [
    ...field('Nome do roteiro', before.name, after.name, text),
    ...personaChanges(before.persona, after.persona)
  ]
  const oldB = new Map(before.blocks.map((b, i) => [b.id, { b, i }]))
  const newIds = new Set(after.blocks.map(b => b.id))
  const keptOld = before.blocks.filter(b => newIds.has(b.id)).map(b => b.id)
  const keptNew = after.blocks.filter(b => oldB.has(b.id)).map(b => b.id)
  const blocks: BlockDiff[] = []
  for (const [i, b] of after.blocks.entries()) {
    const old = oldB.get(b.id)
    if (!old) {
      blocks.push({ kind: 'added', id: b.id, title: b.title, questions: b.questions.map(q => q.text) })
      continue
    }
    const d = blockDiff(old.b, b, old.i, i, keptOld.indexOf(b.id) !== keptNew.indexOf(b.id))
    if (d) blocks.push(d)
  }
  for (const b of before.blocks) if (!newIds.has(b.id)) blocks.push({ kind: 'removed', id: b.id, title: b.title, questions: b.questions.map(q => q.text) })
  return { general, blocks, empty: general.length === 0 && blocks.length === 0 }
}

/** Short count for the summary line: "2 perguntas novas, 1 removida, 3 alteradas". */
export function diffSummary(d: ScriptDiff): string {
  let added = 0
  let removed = 0
  let changed = 0
  for (const b of d.blocks) {
    if (b.kind === 'added') added += b.questions.length
    else if (b.kind === 'removed') removed += b.questions.length
    else
      for (const q of b.questions) {
        if (q.kind === 'added') added++
        else if (q.kind === 'removed') removed++
        else changed++
      }
  }
  const parts = [
    added ? `${added} ${added === 1 ? 'pergunta nova' : 'perguntas novas'}` : '',
    removed ? `${removed} ${removed === 1 ? 'pergunta removida' : 'perguntas removidas'}` : '',
    changed ? `${changed} ${changed === 1 ? 'pergunta alterada' : 'perguntas alteradas'}` : '',
    d.general.length ? `${d.general.length} ${d.general.length === 1 ? 'mudança' : 'mudanças'} nos dados gerais` : ''
  ].filter(Boolean)
  return parts.length ? parts.join(', ') : 'Nenhuma diferença'
}
