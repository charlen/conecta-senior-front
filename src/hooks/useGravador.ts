import { useCallback, useEffect, useRef } from 'react'
import { pickRecorderMimeType } from '../services/voiceApi'

/** Why the recording did not start. */
export type ErroMicrofone = 'negado' | 'sem_microfone' | 'sem_suporte' | 'indisponivel'

/** Plain pt-BR messages for 60+: what happened and what to do. */
export const MENSAGENS_MICROFONE: Record<ErroMicrofone, string> = {
  negado:
    'O navegador não deixou usar o microfone. Toque no cadeado ao lado do endereço do site, escolha "Permitir" no microfone e tente de novo. Se preferir, responda digitando.',
  sem_microfone: 'Não encontramos um microfone neste aparelho. Ligue um microfone e tente de novo, ou responda digitando.',
  sem_suporte: 'Este navegador não consegue gravar áudio. Tente pelo Chrome ou pelo Safari atualizado, ou responda digitando.',
  indisponivel: 'O microfone está sendo usado por outro programa ou não respondeu. Feche outros programas que usam o microfone e tente de novo.'
}

type Opcoes = {
  /** Stops by itself after this long (ms) */
  maxMs: number
  /** Called right before the recorder stops (manual or automatic stop) */
  onParar?: () => void
  /** The finished recording, with the real mime type */
  onAudio: (blob: Blob) => void
}

function erroDe(e: unknown): ErroMicrofone {
  const name = (e as { name?: string } | null)?.name ?? ''
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'negado'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'sem_microfone'
  return 'indisponivel'
}

/**
 * Microphone recording shared by /comecar/voz and /comecar/entrevista: asks for the mic,
 * records with the best format the browser has (webm/opus, or mp4 on Safari), stops by
 * itself after `maxMs` or on `parar()`, and hands the Blob to `onAudio`.
 * `iniciar` resolves to null when recording started, or to the reason it could not.
 */
export function useGravador() {
  const atual = useRef<{ recorder: MediaRecorder; timer: ReturnType<typeof setTimeout>; onParar?: () => void } | null>(null)
  const descartar = useRef(false)

  const parar = useCallback(() => {
    const r = atual.current
    if (!r) return
    atual.current = null
    clearTimeout(r.timer)
    r.onParar?.()
    r.recorder.stop()
  }, [])

  const iniciar = useCallback(async ({ maxMs, onParar, onAudio }: Opcoes): Promise<ErroMicrofone | null> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return 'sem_suporte'
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (e) {
      return erroDe(e)
    }
    const mimeType = pickRecorderMimeType()
    let recorder: MediaRecorder
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
    } catch {
      stream.getTracks?.().forEach(track => track.stop())
      return 'sem_suporte'
    }
    const chunks: Blob[] = []
    recorder.ondataavailable = e => {
      if (e.data && e.data.size > 0) chunks.push(e.data)
    }
    recorder.onstop = () => {
      stream.getTracks?.().forEach(track => track.stop())
      if (descartar.current) return
      // The real format: what the recorder used, else what we asked for, else the chunk's own type.
      const type = recorder.mimeType || mimeType || chunks[0]?.type || 'audio/webm'
      onAudio(new Blob(chunks, { type }))
    }
    descartar.current = false
    recorder.start()
    atual.current = { recorder, onParar, timer: setTimeout(parar, maxMs) }
    return null
  }, [parar])

  // Leaving the screen mid-recording: turn the mic off and drop the audio.
  useEffect(
    () => () => {
      descartar.current = true
      parar()
    },
    [parar]
  )

  return { iniciar, parar }
}
