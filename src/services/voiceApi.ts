/**
 * Voice onboarding (/comecar/voz): every call to the backend voice contract lives here
 * (Titan CS-1029). Both routes are behind the API auth middleware.
 *
 *   POST /voice/transcribe   multipart/form-data, field `audio` (the recording) → { text }
 *   POST /voice/talk         JSON { prompt }                                    → { response }
 *   POST /voice/synthesize   JSON { text, voice_profile_id?, speech_rate? }     → audio (wav/mp3 bytes)
 *     (CS-1069: the interview sends its persona's voice profile and speed; both optional,
 *      without them the backend uses the active voice at normal speed)
 *
 * Errors become `VoiceError` with a `kind` the screen branches on and a plain pt-BR message.
 * A 401 does NOT end the session globally (keepPageOnSessionExpiry): the voice screen keeps
 * what was already transcribed and offers the login link itself.
 */
import { keepPageOnSessionExpiry } from '../utils/session'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

export type VoiceErrorKind =
  | 'no_session' // no token in this browser: the person never logged in
  | 'session_expired' // 401 from the API
  | 'too_long' // 413
  | 'invalid_audio' // 400/415: the backend could not read or convert the recording
  | 'unavailable' // 500/502/503/504: STT/LLM service down
  | 'network' // fetch failed (offline, DNS, CORS)
  | 'empty' // transcription came back empty
  | 'unexpected' // any other status, with the code in the message

export class VoiceError extends Error {
  kind: VoiceErrorKind
  status: number
  constructor(kind: VoiceErrorKind, status = 0) {
    super(kind === 'unexpected' ? `Algo deu errado do nosso lado (erro ${status}). Grave de novo em alguns instantes.` : VOICE_MESSAGES[kind])
    this.name = 'VoiceError'
    this.kind = kind
    this.status = status
  }
}

export const VOICE_MESSAGES: Record<Exclude<VoiceErrorKind, 'unexpected'>, string> = {
  no_session: 'Para usar a voz, entre na sua conta.',
  session_expired: 'Sua sessão expirou. Entre de novo para continuar usando a voz.',
  too_long: 'A gravação ficou longa demais. Grave de novo, falando um pouco de cada vez.',
  invalid_audio: 'Não conseguimos ler a gravação. Grave de novo.',
  unavailable: 'O serviço de voz está indisponível agora. Tente de novo em alguns instantes.',
  network: 'Não conseguimos falar com o servidor. Confira sua internet e tente de novo.',
  empty: 'Não ouvimos nada na gravação. Fale mais perto do microfone e grave de novo.'
}

/** MediaRecorder formats in order of preference: Chrome/Firefox/Android record webm+opus, Safari/iOS only mp4. */
export const RECORDER_MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4'] as const

/**
 * First supported recording format, or undefined to let the browser choose
 * (also when MediaRecorder.isTypeSupported does not exist).
 */
export function pickRecorderMimeType(isTypeSupported?: (type: string) => boolean): string | undefined {
  const check =
    isTypeSupported ??
    (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
      ? (t: string) => MediaRecorder.isTypeSupported(t)
      : undefined)
  if (!check) return undefined
  return RECORDER_MIME_TYPES.find(t => {
    try {
      return check(t)
    } catch {
      return false
    }
  })
}

/** File name sent with the recording; the extension follows the real format (webm by default). */
export function recordingFileName(mimeType: string): string {
  const base = mimeType.split(';')[0].trim().toLowerCase()
  if (base === 'audio/mp4' || base === 'audio/aac' || base === 'audio/x-m4a') return 'fala.mp4'
  if (base === 'audio/ogg') return 'fala.ogg'
  return 'fala.webm'
}

function errorKindFor(status: number): VoiceErrorKind {
  if (status === 401) return 'session_expired'
  if (status === 413) return 'too_long'
  if (status === 400 || status === 415) return 'invalid_audio'
  if (status === 500 || status === 502 || status === 503 || status === 504) return 'unavailable'
  return 'unexpected'
}

function bearer(): string {
  const token = localStorage.getItem('token')
  if (!token) throw new VoiceError('no_session')
  return `Bearer ${token}`
}

async function post(path: string, init: RequestInit): Promise<Record<string, unknown>> {
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, keepPageOnSessionExpiry({ method: 'POST', ...init }))
  } catch {
    throw new VoiceError('network')
  }
  if (res.status === 401) {
    // Same as the global handler, minus the redirect: without this, /entrar would see a
    // "logged in" user and send them straight back here.
    localStorage.removeItem('token')
  }
  if (!res.ok) throw new VoiceError(errorKindFor(res.status), res.status)
  const body = (await res.json().catch(() => null)) as unknown
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
}

/** Sends the recording as multipart field `audio`; the part keeps the blob's real mime type. */
async function transcribe(blob: Blob): Promise<{ text: string }> {
  const authorization = bearer()
  const form = new FormData()
  form.append('audio', blob, recordingFileName(blob.type))
  // No Content-Type header: the browser sets multipart/form-data with the boundary.
  const body = await post('/voice/transcribe', { headers: { Authorization: authorization }, body: form })
  const text = typeof body.text === 'string' ? body.text.trim() : ''
  if (!text) throw new VoiceError('empty', 200)
  return { text }
}

/** Short spoken-style reply to what the person said (optional for the screen). */
async function talk(prompt: string): Promise<{ response: string }> {
  const authorization = bearer()
  const body = await post('/voice/talk', {
    headers: { Authorization: authorization, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt })
  })
  return { response: typeof body.response === 'string' ? body.response.trim() : '' }
}

/** Voice of the interview persona: `voice` is the voice profile id ("" = active voice), `speech_rate` 0/1 = normal. */
export type SynthesizeVoice = { voice?: string; speech_rate?: number }

/** JSON body of /voice/synthesize: optional fields only when they change something. */
export function synthesizeBody(text: string, v: SynthesizeVoice = {}): Record<string, unknown> {
  const body: Record<string, unknown> = { text }
  if (v.voice?.trim()) body.voice_profile_id = v.voice.trim()
  const rate = v.speech_rate
  if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0 && rate !== 1) body.speech_rate = rate
  return body
}

/** Speech for a text (the interview question). Returns the audio as a Blob to play with <audio>. */
async function synthesize(text: string, voice?: SynthesizeVoice): Promise<Blob> {
  const authorization = bearer()
  let res: Response
  try {
    res = await fetch(
      `${API_URL}/voice/synthesize`,
      keepPageOnSessionExpiry({ method: 'POST', headers: { Authorization: authorization, 'Content-Type': 'application/json' }, body: JSON.stringify(synthesizeBody(text, voice)) })
    )
  } catch {
    throw new VoiceError('network')
  }
  if (res.status === 401) localStorage.removeItem('token')
  if (!res.ok) throw new VoiceError(errorKindFor(res.status), res.status)
  return res.blob()
}

export const voiceApi = { transcribe, talk, synthesize }
