import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AdminApiError,
  createVoiceProfile,
  deactivateVoiceProfiles,
  previewVoice,
  toVoiceProfiles,
  transcribeVoiceReference,
  updateVoiceProfile
} from './adminApi'
import { synthesizeBody } from './voiceApi'
import { describeSpeechRate } from '../components/molecules/SpeechRateInput'
import { checkReferenceFile } from '../components/organisms/NewVoiceProfileForm'

const API = 'https://senior-api.zoryuz.com'

describe('voz da entrevistadora (CS-1069)', () => {
  let calls: { url: string; init?: RequestInit }[]
  const reply = (res: Response) =>
    vi.spyOn(window, 'fetch').mockImplementation(async (url, init) => {
      calls.push({ url: String(url), init })
      return res.clone()
    })
  beforeEach(() => {
    calls = []
    localStorage.setItem('token', 'x.e30.sig')
  })
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('normaliza a lista e a origem da voz em uso', () => {
    const v = toVoiceProfiles({ items: [{ id: 7, name: 'Lia', active: true }, { id: 'abc', name: 'Ana' }] })
    expect(v.active_source).toBe('db')
    expect(v.items.map(p => [p.id, p.rawId, p.active])).toEqual([['7', 7, true], ['abc', 'abc', false]])
    expect(toVoiceProfiles({ items: [], active_source: 'env_ref' }).active_source).toBe('env_ref')
    expect(toVoiceProfiles(null)).toEqual({ items: [], active_source: 'instruct' })
  })

  it('cadastra em multipart sem Content-Type manual', async () => {
    reply(new Response(JSON.stringify({ id: 3, name: 'Lia', active: true }), { status: 201 }))
    const p = await createVoiceProfile({ name: 'Lia', ref_text: 'Olá.', audio: new Blob(['RIFF'], { type: 'audio/wav' }), fileName: 'ref.wav', activate: true })
    expect(p.id).toBe('3')
    expect(calls[0].url).toBe(`${API}/admin/voice/profiles`)
    const body = calls[0].init?.body as FormData
    expect(body).toBeInstanceOf(FormData)
    expect([body.get('name'), body.get('ref_text'), body.get('activate')]).toEqual(['Lia', 'Olá.', 'true'])
    expect((body.get('audio') as File).name).toBe('ref.wav')
    expect((calls[0].init?.headers as Record<string, string>)['Content-Type']).toBeUndefined()
  })

  it('erro de duração vira mensagem clara', async () => {
    reply(new Response(JSON.stringify({ error: 'invalid_audio_duration' }), { status: 422 }))
    const e = await createVoiceProfile({ name: 'x', ref_text: 'y', audio: new Blob(['a']), fileName: 'a.wav', activate: false }).catch(err => err)
    expect(e).toBeInstanceOf(AdminApiError)
    expect(e.code).toBe('invalid_audio_duration')
    expect(e.message).toContain('entre 3 e 30 segundos')
  })

  it('413 avisa o limite de 10 MB', async () => {
    reply(new Response('too big', { status: 413 }))
    const e = await transcribeVoiceReference(new Blob(['a']), 'a.wav').catch(err => err)
    expect(e.message).toContain('10 MB')
  })

  it('edita com JSON, desativa com 204 e transcreve', async () => {
    reply(new Response(JSON.stringify({ id: 3, name: 'Novo' })))
    await updateVoiceProfile('3', { name: 'Novo' })
    expect(calls[0].init?.method).toBe('PUT')
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ name: 'Novo' })
    vi.restoreAllMocks()
    reply(new Response(null, { status: 204 }))
    await expect(deactivateVoiceProfiles()).resolves.toBeUndefined()
    expect(calls[1].url).toBe(`${API}/admin/voice/profiles/deactivate`)
    vi.restoreAllMocks()
    reply(new Response(JSON.stringify({ text: ' Olá, tudo bem? ' })))
    await expect(transcribeVoiceReference(new Blob(['a']), 'a.wav')).resolves.toEqual({ text: 'Olá, tudo bem?' })
  })

  it('teste de voz manda o id como veio da API e a velocidade só quando muda', async () => {
    reply(new Response('RIFF', { headers: { 'content-type': 'audio/wav' } }))
    const [profile] = toVoiceProfiles({ items: [{ id: 5, name: 'Lia' }] }).items
    await previewVoice({ text: 'Oi', profile, speech_rate: 0.9 })
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ text: 'Oi', profile_id: 5, speech_rate: 0.9 })
    await previewVoice({ text: 'Oi', speech_rate: 1 })
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ text: 'Oi' })
  })

  it('synthesize da entrevista leva a voz e a velocidade da persona', () => {
    expect(synthesizeBody('Oi')).toEqual({ text: 'Oi' })
    expect(synthesizeBody('Oi', { voice: '', speech_rate: 1 })).toEqual({ text: 'Oi' })
    expect(synthesizeBody('Oi', { voice: '0' , speech_rate: 0 })).toEqual({ text: 'Oi', voice_profile_id: '0' })
    expect(synthesizeBody('Oi', { voice: '12', speech_rate: 0.9 })).toEqual({ text: 'Oi', voice_profile_id: '12', speech_rate: 0.9 })
  })

  it('descreve a velocidade da fala', () => {
    expect(describeSpeechRate(0)).toBe('1× · normal')
    expect(describeSpeechRate(0.9)).toBe('0,9× · um pouco mais devagar')
    expect(describeSpeechRate(0.5)).toBe('0,5× · bem mais devagar')
    expect(describeSpeechRate(1.5)).toBe('1,5× · bem mais rápido')
  })

  it('confere o arquivo de referência antes de enviar', () => {
    expect(checkReferenceFile({ name: 'ref.wav', type: 'audio/wav', size: 1000 })).toBe('')
    expect(checkReferenceFile({ name: 'ref.m4a', type: '', size: 1000 })).toBe('')
    expect(checkReferenceFile({ name: 'foto.png', type: 'image/png', size: 1000 })).toContain('arquivo de áudio')
    expect(checkReferenceFile({ name: 'ref.wav', type: 'audio/wav', size: 11 * 1024 * 1024 })).toContain('10 MB')
  })
})
