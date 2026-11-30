import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getVoiceHealth, toAiConfigItem, toVoiceHealth } from './adminApi'
import { validateConfigValue } from '../components/organisms/AiConfigPanel'
import { formatLatency } from '../components/organisms/VoiceQuickTest'

describe('admin: voz sem deploy (CS-1054)', () => {
  beforeEach(() => localStorage.setItem('token', 'x.e30.sig'))
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('itens VOICE_ vão para o grupo voz, com opções e confirmação', () => {
    const lang = toAiConfigItem({ chave: 'VOICE_STT_LANGUAGE', grupo: 'voz', tipo: 'opcao', opcoes: ['pt', 'en', 'es'], valor: 'pt' })
    expect(lang).toMatchObject({ grupo: 'voz', tipo: 'opcao', opcoes: ['pt', 'en', 'es'], confirmar: false })
    const url = toAiConfigItem({ chave: 'VOICE_STT_URL', tipo: 'url', confirmar: true })
    expect(url).toMatchObject({ grupo: 'voz', confirmar: true })
    expect(toAiConfigItem({ chave: 'AI_PRIMARY_MODEL' })).toMatchObject({ grupo: 'ia', opcoes: [], confirmar: false })
  })

  it('valida opção e frase como o backend', () => {
    const lang = toAiConfigItem({ chave: 'VOICE_STT_LANGUAGE', tipo: 'opcao', opcoes: ['pt', 'en', 'es'] })
    expect(validateConfigValue(lang, 'fr')).toBe('Escolha uma das opções: pt, en, es.')
    expect(validateConfigValue(lang, 'ES')).toBe('')
    const instruct = toAiConfigItem({ chave: 'VOICE_TTS_INSTRUCT', tipo: 'frase' })
    expect(validateConfigValue(instruct, 'female, low pitch')).toBe('')
    expect(validateConfigValue(instruct, 'a\nb')).toMatch(/uma linha/)
    expect(validateConfigValue(instruct, 'x'.repeat(201))).toMatch(/200/)
    const timeout = toAiConfigItem({ chave: 'VOICE_TIMEOUT_SECONDS', tipo: 'inteiro', minimo: 5, maximo: 300 })
    expect(validateConfigValue(timeout, '4')).toBe('Use um valor entre 5 e 300.')
  })

  it('teste rápido: lê as duas partes e manda a frase', async () => {
    const h = toVoiceHealth({ ok: true, stt: { ok: true, url: 'http://stt', latencia_ms: 55, detalhe: 'Bom dia' }, tts: { ok: false, url: 'http://tts', latencia_ms: 1200, erro: 'tts fora' } })
    expect(h.ok).toBe(false)
    expect(h.stt).toMatchObject({ ok: true, latencia_ms: 55, detalhe: 'Bom dia', erro: '' })
    expect(h.tts).toMatchObject({ ok: false, erro: 'tts fora' })
    expect(toVoiceHealth(null).stt).toMatchObject({ ok: false, url: '', latencia_ms: 0 })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ stt: { ok: true }, tts: { ok: true } }), { status: 200 }))
    expect((await getVoiceHealth(' Olá ')).ok).toBe(true)
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/admin\/voice\/health\?texto=Ol%C3%A1$/)
  })

  it('formata a latência', () => {
    expect(formatLatency(55.4)).toBe('55 ms')
    expect(formatLatency(1250)).toBe('1,3 s')
  })
})
