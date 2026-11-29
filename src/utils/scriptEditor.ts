/** Pure helpers of the interview script editor (CS-1035). Paths follow the 422 `details`. */
import type { InterviewScript, ScriptBlock, ScriptIssue, ScriptQuestion } from '../types/interviewScript'

export const MAX_FOLLOWUPS = 5
const ID_RE = /^[a-z0-9_-]{1,64}$/

/** `base`, `base_2`, `base_3`... whichever is not taken. */
export function uniqueId(base: string, taken: Iterable<string>): string {
  const used = new Set(taken)
  if (!used.has(base)) return base
  let n = 2
  while (used.has(`${base}_${n}`)) n++
  return `${base}_${n}`
}

export function allQuestionIds(blocks: ScriptBlock[]): string[] {
  return blocks.flatMap(b => b.questions.map(q => q.id))
}

export function newQuestion(blocks: ScriptBlock[]): ScriptQuestion {
  return {
    id: uniqueId('pergunta', allQuestionIds(blocks)),
    text: '',
    goal: '',
    sufficiency_criteria: [],
    followup_hints: [],
    good_examples: [],
    profile_fields: [],
    max_followups: 2,
    required: false,
    enabled: true,
    condition: ''
  }
}

export function newBlock(blocks: ScriptBlock[]): ScriptBlock {
  return {
    id: uniqueId('bloco', blocks.map(b => b.id)),
    title: '',
    profile_section: 'experiencia',
    enabled: true,
    questions: []
  }
}

/** Moves the item at `index` by `delta` (-1 up, +1 down); same array when out of range. */
export function move<T>(list: T[], index: number, delta: number): T[] {
  const to = index + delta
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list
  const next = list.slice()
  const [item] = next.splice(index, 1)
  next.splice(to, 0, item)
  return next
}

/** "uma linha por item" textarea <-> string[] */
export const linesToList = (text: string): string[] => text.split('\n').map(s => s.trim()).filter(Boolean)
export const listToLines = (list: string[]): string => list.join('\n')

/**
 * Same rules as the backend (ids unique, text and goal required, max_followups 0..5);
 * `forPublish` also asks for at least one enabled question. The backend still decides.
 */
export function validateScript(script: Pick<InterviewScript, 'name' | 'persona' | 'blocks'>, forPublish = false): ScriptIssue[] {
  const out: ScriptIssue[] = []
  if (!script.name.trim()) out.push({ path: 'name', message: 'Dê um nome ao roteiro.' })
  if (forPublish && !script.persona.agent_name.trim()) out.push({ path: 'persona.agent_name', message: 'Para publicar, informe o nome da entrevistadora.' })
  const rate = script.persona.speech_rate
  if (!(rate === 0 || (rate >= 0.5 && rate <= 2))) out.push({ path: 'persona.speech_rate', message: 'Use uma velocidade entre 0,5 e 2 (ou 0 para a padrão).' })

  const blockIds = new Set<string>()
  const questionIds = new Set<string>()
  let enabledQuestions = 0
  script.blocks.forEach((b, bi) => {
    const bp = `blocks[${bi}]`
    if (!b.id.trim()) out.push({ path: `${bp}.id`, message: 'Informe o identificador do bloco.' })
    else if (!ID_RE.test(b.id)) out.push({ path: `${bp}.id`, message: 'Use até 64 letras minúsculas, números, _ ou - (sem acento nem espaço).' })
    else if (blockIds.has(b.id)) out.push({ path: `${bp}.id`, message: `Já existe outro bloco com o identificador "${b.id}".` })
    blockIds.add(b.id)
    if (!b.title.trim()) out.push({ path: `${bp}.title`, message: 'Dê um título ao bloco.' })
    b.questions.forEach((q, qi) => {
      const qp = `${bp}.questions[${qi}]`
      if (!q.id.trim()) out.push({ path: `${qp}.id`, message: 'Informe o identificador da pergunta.' })
      else if (!ID_RE.test(q.id)) out.push({ path: `${qp}.id`, message: 'Use até 64 letras minúsculas, números, _ ou - (sem acento nem espaço).' })
      else if (questionIds.has(q.id)) out.push({ path: `${qp}.id`, message: `Já existe outra pergunta com o identificador "${q.id}".` })
      questionIds.add(q.id)
      if (!q.text.trim()) out.push({ path: `${qp}.text`, message: 'Escreva o texto da pergunta.' })
      if (!q.goal.trim()) out.push({ path: `${qp}.goal`, message: 'Diga o que queremos descobrir com esta pergunta.' })
      if (!Number.isInteger(q.max_followups) || q.max_followups < 0 || q.max_followups > MAX_FOLLOWUPS)
        out.push({ path: `${qp}.max_followups`, message: `Use um número de 0 a ${MAX_FOLLOWUPS}.` })
      if (q.required && !q.enabled) out.push({ path: `${qp}.enabled`, message: 'Uma pergunta obrigatória precisa estar ativa.' })
      if (b.enabled && q.enabled) enabledQuestions++
    })
  })
  if (forPublish && enabledQuestions === 0) out.push({ path: 'blocks', message: 'Para publicar, deixe pelo menos uma pergunta ativa.' })
  return out
}

/** First message per path (the field shows one at a time). */
export function issuesByPath(issues: ScriptIssue[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const i of issues) if (!(i.path in map)) map[i.path] = i.message
  return map
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Nome do roteiro',
  agent_name: 'Nome da entrevistadora',
  greeting: 'Saudação',
  closing: 'Despedida',
  tone: 'Tom',
  voice: 'Voz',
  speech_rate: 'Velocidade da fala',
  id: 'Identificador',
  title: 'Título',
  profile_section: 'Parte do currículo',
  text: 'Pergunta',
  goal: 'Objetivo',
  max_followups: 'Máximo de perguntas extras',
  sufficiency_criteria: 'Critérios de resposta suficiente',
  followup_hints: 'Sugestões de pergunta extra',
  good_examples: 'Exemplos de boa resposta',
  profile_fields: 'Campos do perfil',
  condition: 'Condição',
  questions: 'Perguntas',
  blocks: 'Blocos'
}

/** "blocks[1].questions[0].text" -> "Bloco 2 › Pergunta 1 › Pergunta" (for the error summary). */
export function pathLabel(path: string): string {
  const parts: string[] = []
  const re = /(\w+)(?:\[(\d+)\])?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(path))) {
    const [, key, index] = m
    if (key === 'persona') parts.push('Entrevistadora')
    else if (key === 'blocks' && index !== undefined) parts.push(`Bloco ${Number(index) + 1}`)
    else if (key === 'questions' && index !== undefined) parts.push(`Pergunta ${Number(index) + 1}`)
    else parts.push(FIELD_LABELS[key] ?? key)
  }
  return parts.join(' › ')
}

export type SpokenLine = { kind: 'greeting' | 'block' | 'question' | 'closing'; text: string; note?: string }

/** What the candidate hears, in order: greeting, active blocks and questions, closing. */
export function spokenPreview(script: Pick<InterviewScript, 'persona' | 'blocks'>): SpokenLine[] {
  const out: SpokenLine[] = []
  if (script.persona.greeting.trim()) out.push({ kind: 'greeting', text: script.persona.greeting.trim() })
  for (const b of script.blocks) {
    if (!b.enabled) continue
    const questions = b.questions.filter(q => q.enabled && q.text.trim())
    if (questions.length === 0) continue
    out.push({ kind: 'block', text: b.title.trim() || 'Bloco sem título' })
    for (const q of questions) {
      const notes = [q.required ? 'obrigatória' : 'pode pular', q.condition.trim() ? `só se: ${q.condition.trim()}` : ''].filter(Boolean)
      out.push({ kind: 'question', text: q.text.trim(), note: notes.join(' · ') })
    }
  }
  if (script.persona.closing.trim()) out.push({ kind: 'closing', text: script.persona.closing.trim() })
  return out
}

export function countQuestions(blocks: ScriptBlock[]): { total: number; active: number } {
  let total = 0
  let active = 0
  for (const b of blocks)
    for (const q of b.questions) {
      total++
      if (b.enabled && q.enabled) active++
    }
  return { total, active }
}
