import { describe, expect, it } from 'vitest'
import type { InterviewScript, ScriptQuestion } from '../types/interviewScript'
import { diffScripts, diffSummary } from './scriptDiff'

const q = (id: string, text: string, extra: Partial<ScriptQuestion> = {}): ScriptQuestion => ({
  id,
  text,
  goal: 'objetivo',
  sufficiency_criteria: [],
  followup_hints: [],
  good_examples: [],
  profile_fields: [],
  max_followups: 2,
  required: false,
  enabled: true,
  condition: '',
  ...extra
})

const base = (): Pick<InterviewScript, 'name' | 'persona' | 'blocks'> => ({
  name: 'Roteiro',
  persona: { agent_name: 'Lia', greeting: 'Olá!', closing: 'Obrigada!', tone: 'acolhedor', voice: '', speech_rate: 0.9 },
  blocks: [
    { id: 'trajetoria', title: 'Trajetória', profile_section: 'experiencia', enabled: true, questions: [q('ultimo', 'Qual foi seu último trabalho?'), q('dia', 'Como era seu dia?')] },
    { id: 'estudos', title: 'Estudos', profile_section: 'formacao', enabled: true, questions: [q('cursos', 'Fez algum curso?')] }
  ]
})

describe('diffScripts', () => {
  it('sem diferença', () => {
    const d = diffScripts(base(), base())
    expect(d.empty).toBe(true)
    expect(diffSummary(d)).toBe('Nenhuma diferença')
  })

  it('persona, pergunta alterada, nova, removida, bloco novo e removido', () => {
    const a = base()
    const b = base()
    b.persona.tone = 'formal'
    b.persona.speech_rate = 1
    b.blocks[0].questions[1] = { ...b.blocks[0].questions[1], text: 'Como era um dia comum?', required: true, followup_hints: ['Dê um exemplo'] }
    b.blocks[0].questions.push(q('orgulho', 'Do que você se orgulha?'))
    b.blocks[0].questions.splice(0, 1)
    b.blocks.splice(1, 1)
    b.blocks.push({ id: 'objetivo', title: 'O que procura', profile_section: 'objetivo', enabled: true, questions: [q('busca', 'O que você procura?')] })
    const d = diffScripts(a, b)
    expect(d.general).toEqual([
      { label: 'Tom', before: 'acolhedor', after: 'formal' },
      { label: 'Velocidade da fala', before: '0,9×', after: 'normal (1×)' }
    ])
    const traj = d.blocks[0]
    expect(traj.kind).toBe('changed')
    if (traj.kind !== 'changed') return
    expect(traj.questions.map(x => `${x.kind}:${x.id}`)).toEqual(['changed:dia', 'added:orgulho', 'removed:ultimo'])
    const dia = traj.questions[0]
    expect(dia.kind === 'changed' && dia.changes).toEqual([
      { label: 'Pergunta', before: 'Como era seu dia?', after: 'Como era um dia comum?' },
      { label: 'Obrigatória', before: 'não', after: 'sim' },
      { label: 'Sugestões de pergunta extra', before: '(vazio)', after: 'Dê um exemplo' }
    ])
    expect(dia.kind === 'changed' && dia.moved).toBeUndefined() // removal of the one above is not a move
    expect(d.blocks.map(x => `${x.kind}:${x.id}`)).toEqual(['changed:trajetoria', 'added:objetivo', 'removed:estudos'])
    expect(diffSummary(d)).toBe('2 perguntas novas, 2 perguntas removidas, 1 pergunta alterada, 2 mudanças nos dados gerais')
  })

  it('mudança de ordem de perguntas e blocos', () => {
    const a = base()
    const b = base()
    b.blocks[0].questions.reverse()
    b.blocks.reverse()
    const d = diffScripts(a, b)
    const traj = d.blocks.find(x => x.id === 'trajetoria')
    expect(traj?.kind === 'changed' && traj.moved).toEqual({ from: 1, to: 2 })
    expect(traj?.kind === 'changed' && traj.questions.map(x => x.kind === 'changed' && x.moved)).toEqual([{ from: 2, to: 1 }, { from: 1, to: 2 }])
    expect(traj?.kind === 'changed' && traj.questions.every(x => x.kind === 'changed' && x.changes.length === 0)).toBe(true)
  })
})
