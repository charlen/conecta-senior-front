import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VOICE_MESSAGES, VoiceError, pickRecorderMimeType, recordingFileName, voiceApi } from './voiceApi'

const API = 'https://senior-api.zoryuz.com'

type Call = { url: string; init?: RequestInit }
let calls: Call[] = []

function reply(status: number, body: unknown) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

async function failure(p: Promise<unknown>): Promise<VoiceError> {
  try {
    await p
  } catch (e) {
    expect(e).toBeInstanceOf(VoiceError)
    return e as VoiceError
  }
  throw new Error('expected a VoiceError')
}

const audio = (type = 'audio/webm;codecs=opus') => new Blob([new Uint8Array([26, 69, 223, 163])], { type })

beforeEach(() => {
  calls = []
  localStorage.setItem('token', 'tkn')
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('voiceApi.transcribe', () => {
  it('envia a gravação em multipart, campo audio, com o tipo real e o token', async () => {
    reply(200, { text: '  Trabalhei 20 anos como contador.  ' })
    const blob = audio()
    await expect(voiceApi.transcribe(blob)).resolves.toEqual({ text: 'Trabalhei 20 anos como contador.' })

    expect(calls).toHaveLength(1)
    const { url, init } = calls[0]
    expect(url).toBe(`${API}/voice/transcribe`)
    expect(init?.method).toBe('POST')
    const headers = new Headers(init?.headers)
    expect(headers.get('Authorization')).toBe('Bearer tkn')
    // The browser must set multipart/form-data with the boundary itself.
    expect(headers.has('Content-Type')).toBe(false)
    expect(init?.body).toBeInstanceOf(FormData)
    const part = (init?.body as FormData).get('audio')
    expect(part).toBeInstanceOf(File)
    expect((part as File).name).toBe('fala.webm')
    expect((part as File).type).toBe('audio/webm;codecs=opus')
    expect((part as File).size).toBe(blob.size)
  })

  it('gravação do Safari (mp4) vai com o tipo e a extensão certos', async () => {
    reply(200, { text: 'oi' })
    await voiceApi.transcribe(audio('audio/mp4'))
    const part = (calls[0].init?.body as FormData).get('audio') as File
    expect(part.name).toBe('fala.mp4')
    expect(part.type).toBe('audio/mp4')
  })

  it('transcrição vazia vira erro "empty"', async () => {
    reply(200, { text: '   ' })
    const e = await failure(voiceApi.transcribe(audio()))
    expect(e.kind).toBe('empty')
    expect(e.message).toBe(VOICE_MESSAGES.empty)
  })

  it('sem token não chama a API', async () => {
    const fn = reply(200, { text: 'x' })
    localStorage.removeItem('token')
    const e = await failure(voiceApi.transcribe(audio()))
    expect(e.kind).toBe('no_session')
    expect(e.message).toBe('Para usar a voz, entre na sua conta.')
    expect(fn).not.toHaveBeenCalled()
  })

  it.each([
    [401, 'session_expired', 'Sua sessão expirou. Entre de novo para continuar usando a voz.'],
    [413, 'too_long', 'A gravação ficou longa demais. Grave de novo, falando um pouco de cada vez.'],
    [400, 'invalid_audio', 'Não conseguimos ler a gravação. Grave de novo.'],
    [500, 'unavailable', 'O serviço de voz está indisponível agora. Tente de novo em alguns instantes.'],
    [502, 'unavailable', 'O serviço de voz está indisponível agora. Tente de novo em alguns instantes.'],
    [503, 'unavailable', 'O serviço de voz está indisponível agora. Tente de novo em alguns instantes.'],
    [504, 'unavailable', 'O serviço de voz está indisponível agora. Tente de novo em alguns instantes.'],
    [418, 'unexpected', 'Algo deu errado do nosso lado (erro 418). Grave de novo em alguns instantes.']
  ])('HTTP %i vira "%s" com mensagem própria', async (status, kind, message) => {
    reply(status, { error: 'x' })
    const e = await failure(voiceApi.transcribe(audio()))
    expect(e.kind).toBe(kind)
    expect(e.status).toBe(status)
    expect(e.message).toBe(message)
  })

  it('401 apaga o token (o /entrar não manda de volta como se ainda estivesse logado)', async () => {
    reply(401, { error: 'invalid token' })
    await failure(voiceApi.transcribe(audio()))
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('503 mantém o token', async () => {
    reply(503, { error: 'stt down' })
    await failure(voiceApi.transcribe(audio()))
    expect(localStorage.getItem('token')).toBe('tkn')
  })

  it('falha de rede vira "network"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    const e = await failure(voiceApi.transcribe(audio()))
    expect(e.kind).toBe('network')
    expect(e.message).toBe('Não conseguimos falar com o servidor. Confira sua internet e tente de novo.')
  })
})

describe('voiceApi.talk', () => {
  it('envia { prompt } em JSON com o token e devolve { response }', async () => {
    reply(200, { response: 'Obrigado!' })
    await expect(voiceApi.talk('Fui contador.')).resolves.toEqual({ response: 'Obrigado!' })
    const { url, init } = calls[0]
    expect(url).toBe(`${API}/voice/talk`)
    expect(init?.method).toBe('POST')
    const headers = new Headers(init?.headers)
    expect(headers.get('Authorization')).toBe('Bearer tkn')
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(JSON.parse(init?.body as string)).toEqual({ prompt: 'Fui contador.' })
  })

  it('resposta sem response vira texto vazio; erros seguem o mesmo mapa', async () => {
    reply(200, {})
    await expect(voiceApi.talk('x')).resolves.toEqual({ response: '' })
    reply(502, { error: 'bad gateway' })
    expect((await failure(voiceApi.talk('x'))).kind).toBe('unavailable')
  })
})

describe('formato da gravação', () => {
  it('prefere webm/opus, depois mp4 (Safari/iOS), senão o padrão do navegador', () => {
    expect(pickRecorderMimeType(() => true)).toBe('audio/webm;codecs=opus')
    expect(pickRecorderMimeType(t => t === 'audio/mp4')).toBe('audio/mp4')
    expect(pickRecorderMimeType(() => false)).toBeUndefined()
    expect(pickRecorderMimeType(() => { throw new Error('x') })).toBeUndefined()
  })
  it('sem MediaRecorder.isTypeSupported deixa o navegador escolher', () => {
    vi.stubGlobal('MediaRecorder', class {})
    expect(pickRecorderMimeType()).toBeUndefined()
  })
  it('nome do arquivo segue o tipo', () => {
    expect(recordingFileName('audio/webm;codecs=opus')).toBe('fala.webm')
    expect(recordingFileName('audio/mp4')).toBe('fala.mp4')
    expect(recordingFileName('audio/ogg;codecs=opus')).toBe('fala.ogg')
    expect(recordingFileName('')).toBe('fala.webm')
  })
})
