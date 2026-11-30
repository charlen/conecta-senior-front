import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AiResumeError } from './aiResumeApi'
import { fileNameFrom, jobPrepApi, toLetterProposal, toPrep, toTailorProposal } from './jobPrepApi'
import { isCandidateOnlyPath, isJobPrepPath, isProtectedPath, redirectFor } from '../utils/roles'
import { jobIdFromPath } from '../pages/PreparoCandidaturaPage'

type Call = { url: string; init?: RequestInit }
let calls: Call[] = []

function reply(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  }))
}

beforeEach(() => {
  calls = []
  localStorage.setItem('token', 'tkn')
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('jobPrepApi mappers', () => {
  it('toPrep completa campos ausentes', () => {
    const p = toPrep({ vaga: { id: 'j1', titulo: 'Auxiliar' }, termos: [{ termo: 'Excel', tem: true }, { termo: '' }], carta: { texto: '' } })
    expect(p.vaga).toEqual({ id: 'j1', titulo: 'Auxiliar', empresa: '', status: 'open' })
    expect(p.termos).toEqual([{ termo: 'Excel', tem: true }])
    expect(p.curriculo).toBeNull()
    expect(p.carta).toBeNull()
    expect(p.tons).toEqual(['cordial', 'formal', 'direto'])
    expect(p.base.skills).toEqual([])
  })

  it('toTailorProposal só aceita campos que a versão por vaga pode mudar', () => {
    const t = toTailorProposal({
      itens: [
        { id: 'a', campo: 'summary', sugerido: 'x', precisa_info: { pergunta: 'Quantos?' } },
        { id: 'b', campo: 'skills', sugerido: 'x' },
        { id: 'c', campo: 'experiences[1].description', bloqueada: true, motivo_bloqueio: 'cita SAP' },
        { id: 'd', campo: 'education[0].course' }
      ],
      habilidades: ['Excel', 1]
    })
    expect(t.itens.map(i => i.campo)).toEqual(['summary', 'experiences[1].description'])
    expect(t.itens[0].precisa_info).toEqual({ pergunta: 'Quantos?' })
    expect(t.itens[1].bloqueada).toBe(true)
    expect(t.habilidades).toEqual(['Excel'])
  })

  it('toLetterProposal e nome do arquivo', () => {
    expect(toLetterProposal({ texto: 'Olá', avisos: ['aposentada'] })).toEqual({ modelo: '', texto: 'Olá', explicacao: '', bloqueada: false, avisos: ['aposentada'] })
    expect(fileNameFrom('attachment; filename="curriculo-maria.pdf"', 'x.pdf')).toBe('curriculo-maria.pdf')
    expect(fileNameFrom(null, 'x.pdf')).toBe('x.pdf')
  })
})

describe('jobPrepApi chamadas', () => {
  it('pede a sugestão de carta com o tom e o token', async () => {
    reply(201, { texto: 'Olá' })
    const l = await jobPrepApi.suggestLetter('j 1', 'formal')
    expect(l.texto).toBe('Olá')
    expect(calls[0].url).toMatch(/\/profiles\/me\/vagas\/j%201\/preparo\/carta\/sugestao$/)
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ tom: 'formal' })
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer tkn')
  })

  it('traduz erros: consentimento, vaga inexistente, habilidades', async () => {
    reply(403, { error: 'consent_required' })
    await expect(jobPrepApi.suggestResume('j1')).rejects.toBeInstanceOf(AiResumeError)
    reply(404, { error: 'job_not_found' })
    await expect(jobPrepApi.get('j1')).rejects.toThrow('Não encontramos esta vaga')
    reply(422, { error: 'skills_changed', message: 'Na versão para a vaga, as habilidades só mudam de ordem.' })
    await expect(jobPrepApi.saveResume('j1', { enviar: false })).rejects.toThrow('só mudam de ordem')
    reply(422, { error: 'factuality', itens: ['SAP'] })
    await expect(jobPrepApi.saveResume('j1', { enviar: false })).rejects.toThrow('(SAP)')
  })
})

describe('rota /vagas/:id/preparar', () => {
  it('é só de candidato e pede sessão', () => {
    expect(jobIdFromPath('/vagas/abc-1/preparar')).toBe('abc-1')
    expect(jobIdFromPath('/vagas/abc/candidatos')).toBe('')
    expect(isJobPrepPath('/vagas/abc/preparar')).toBe(true)
    expect(isProtectedPath('/vagas/abc/preparar')).toBe(true)
    expect(isCandidateOnlyPath('/vagas/abc/preparar')).toBe(true)
    expect(redirectFor('/vagas/abc/preparar', 'company')).not.toBeNull()
    expect(redirectFor('/vagas/abc/preparar', 'candidate')).toBeNull()
  })
})
