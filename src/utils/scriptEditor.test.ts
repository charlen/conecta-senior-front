import { describe, expect, it } from 'vitest'
import type { InterviewScript } from '../types/interviewScript'
import { toScript } from '../services/adminApi'
import { countQuestions, issuesByPath, linesToList, move, newBlock, newQuestion, pathLabel, spokenPreview, uniqueId, validateScript } from './scriptEditor'

function script(): InterviewScript {
  return toScript({
    id: 1,
    name: 'Roteiro padrão',
    status: 'draft',
    persona: { agent_name: 'Lia', greeting: 'Olá! Eu sou a Lia.', closing: 'Obrigada!', tone: 'acolhedor' },
    blocks: [
      {
        id: 'trajetoria',
        title: 'Sua trajetória',
        profile_section: 'experiencia',
        questions: [
          { id: 'dia_a_dia', text: 'Como era o seu dia a dia?', goal: 'responsabilidades', max_followups: 2 },
          { id: 'lideranca', text: 'Já liderou pessoas?', goal: 'liderança', enabled: false }
        ]
      },
      { id: 'objetivo', title: 'O que você busca', profile_section: 'objetivo', enabled: false, questions: [{ id: 'busca', text: 'O que procura?', goal: 'objetivo' }] }
    ]
  })
}

describe('scriptEditor', () => {
  it('gera identificadores únicos para itens novos', () => {
    expect(uniqueId('pergunta', [])).toBe('pergunta')
    expect(uniqueId('pergunta', ['pergunta', 'pergunta_2'])).toBe('pergunta_3')
    const s = script()
    expect(newBlock(s.blocks).id).toBe('bloco')
    expect(newQuestion([{ ...newBlock([]), questions: [newQuestion([])] }]).id).toBe('pergunta_2')
  })

  it('move itens para cima e para baixo sem sair da lista', () => {
    expect(move(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
    expect(move(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b'])
    const same = ['a', 'b']
    expect(move(same, 0, -1)).toBe(same)
    expect(move(same, 1, 1)).toBe(same)
  })

  it('valida campos obrigatórios, ids repetidos e o limite de perguntas extras', () => {
    expect(validateScript(script())).toEqual([])
    const s = script()
    s.name = ' '
    s.blocks[0].questions[1].id = 'dia_a_dia'
    s.blocks[0].questions[0].text = ''
    s.blocks[0].questions[0].goal = ''
    s.blocks[0].questions[0].max_followups = 6
    s.blocks[1].id = 'Objetivo Final'
    const paths = validateScript(s).map(i => i.path)
    expect(paths).toEqual([
      'name',
      'blocks[0].questions[0].text',
      'blocks[0].questions[0].goal',
      'blocks[0].questions[0].max_followups',
      'blocks[0].questions[1].id',
      'blocks[1].id'
    ])
    expect(issuesByPath(validateScript(s))['blocks[0].questions[1].id']).toContain('"dia_a_dia"')
  })

  it('para publicar precisa de pelo menos uma pergunta ativa', () => {
    const s = script()
    s.blocks[0].questions[0].enabled = false
    expect(validateScript(s)).toEqual([])
    expect(validateScript(s, true)).toEqual([{ path: 'blocks', message: 'Para publicar, deixe pelo menos uma pergunta ativa.' }])
    expect(countQuestions(script().blocks)).toEqual({ total: 3, active: 1 })
  })

  it('regras do backend: obrigatória ativa, velocidade 0 = padrão, entrevistadora para publicar', () => {
    const s = script()
    s.blocks[0].questions[1].required = true
    s.persona.speech_rate = 0
    expect(validateScript(s).map(i => i.path)).toEqual(['blocks[0].questions[1].enabled'])
    s.persona.speech_rate = 0.3
    s.persona.agent_name = ''
    expect(validateScript(s).map(i => i.path)).toEqual(['persona.speech_rate', 'blocks[0].questions[1].enabled'])
    expect(validateScript(s, true).map(i => i.path)).toContain('persona.agent_name')
    s.blocks[0].id = 'x'.repeat(65)
    expect(validateScript(s).map(i => i.path)).toContain('blocks[0].id')
  })

  it('pré-visualiza só o que será falado, na ordem', () => {
    const lines = spokenPreview(script())
    expect(lines.map(l => [l.kind, l.text])).toEqual([
      ['greeting', 'Olá! Eu sou a Lia.'],
      ['block', 'Sua trajetória'],
      ['question', 'Como era o seu dia a dia?'],
      ['closing', 'Obrigada!']
    ])
    expect(lines[2].note).toBe('pode pular')
  })

  it('traduz o caminho do erro para o administrador', () => {
    expect(pathLabel('blocks[1].questions[0].text')).toBe('Bloco 2 › Pergunta 1 › Pergunta')
    expect(pathLabel('persona.greeting')).toBe('Entrevistadora › Saudação')
    expect(linesToList(' a \n\n b ')).toEqual(['a', 'b'])
  })
})
