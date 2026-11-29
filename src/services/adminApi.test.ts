import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminApiError, normalizePath, saveDraft, toAiStatus, toScript } from './adminApi'

describe('adminApi', () => {
  beforeEach(() => localStorage.setItem('token', 'x.e30.sig'))
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('preenche padrões do roteiro', () => {
    const s = toScript({ id: 4, status: 'xyz', blocks: [{ id: 'b', questions: [{ id: 'q' }] }] })
    expect(s.status).toBe('draft')
    expect(s.persona.speech_rate).toBe(1)
    expect(s.blocks[0].profile_section).toBe('experiencia')
    expect(s.blocks[0].questions[0]).toMatchObject({ enabled: true, required: false, max_followups: 2, sufficiency_criteria: [] })
  })

  it('normaliza o caminho dos erros 422', () => {
    expect(normalizePath('blocks.0.questions.12.text')).toBe('blocks[0].questions[12].text')
    expect(normalizePath('blocks[0].questions[1].goal')).toBe('blocks[0].questions[1].goal')
    expect(normalizePath('name')).toBe('name')
  })

  it('devolve os detalhes do 422 invalid_script', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'invalid_script', message: 'Corrija os campos.', details: [{ path: 'blocks.0.title', message: 'Obrigatório' }] }), { status: 422 })
    )
    const err = await saveDraft(1, toScript({})).catch(e => e)
    expect(err).toBeInstanceOf(AdminApiError)
    expect(err).toMatchObject({ status: 422, code: 'invalid_script', message: 'Corrija os campos.', details: [{ path: 'blocks[0].title', message: 'Obrigatório' }] })
  })

  it('409 not_draft sem mensagem usa o texto padrão', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: 'not_draft' }), { status: 409 }))
    const err = await saveDraft(1, toScript({})).catch(e => e)
    expect(err.message).toContain('já foi publicado')
  })

  it('lê o estado da IA com valores padrão', () => {
    const s = toAiStatus({ provedor_atual: 'ollama', breaker: { estado: 'OPEN', ultimas_falhas: [{ em: 'x', provedor: 'ollama', erro: 'timeout' }] } })
    expect(s.breaker.estado).toBe('OPEN')
    expect(s.breaker.ultimas_falhas).toHaveLength(1)
    expect(s.config_efetiva).toEqual({})
  })
})
