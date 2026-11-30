/**
 * "Teste rápido da voz" in /admin/ia (CS-1054): checks the transcription (Whisper) and the
 * speech (OmniVoice) with the settings in use, right after changing them, without deploy.
 * - Testar transcrição: a short audio file → /admin/voice/transcribe → text and time.
 * - Testar fala: a phrase → /admin/voice/preview → plays it and shows the time.
 * - Testar os dois serviços: /admin/voice/health → each part with time and error.
 * Nothing is saved: the audio only goes to the services and back.
 */
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../atoms/Button'
import { Spinner } from '../atoms/Spinner'
import { getVoiceHealth, previewVoice, transcribeVoiceReference, type VoiceHealth, type VoiceHealthPart } from '../../services/adminApi'

const DEFAULT_PHRASE = 'Bom dia! Este é um teste rápido da voz.'
const MAX_FILE_MB = 10

const inputClass = 'w-full rounded-xl border-2 border-slate-300 bg-white p-3 text-lg text-slate-900 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/30'

/** "1,2 s" or "350 ms". */
export function formatLatency(ms: number): string {
  if (ms < 1000) return `${Math.max(0, Math.round(ms))} ms`
  return `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`
}

type Result = { tipo: 'ok' | 'erro'; texto: string; ms?: number }

function ResultBox({ r, testid }: { r: Result; testid: string }) {
  return (
    <div
      role={r.tipo === 'erro' ? 'alert' : 'status'}
      data-testid={testid}
      className={`mt-3 rounded-xl border p-3 text-base ${r.tipo === 'erro' ? 'border-red-300 bg-red-50 text-red-900' : 'border-green-300 bg-green-50 text-green-900'}`}
    >
      {r.tipo === 'ok' && r.ms !== undefined && <p className="font-semibold">Respondeu em {formatLatency(r.ms)}</p>}
      <p className={r.tipo === 'erro' ? 'font-semibold' : 'break-words'}>{r.texto}</p>
    </div>
  )
}

function HealthPart({ nome, p }: { nome: string; p: VoiceHealthPart }) {
  return (
    <li className="py-2">
      <p className="text-lg font-bold">
        <span aria-hidden="true">{p.ok ? '✓ ' : '✗ '}</span>
        {nome}: {p.ok ? 'funcionando' : 'com problema'} <span className="font-normal">· {formatLatency(p.latencia_ms)}</span>
      </p>
      <p className="break-all font-mono text-sm text-slate-700">{p.url}</p>
      {p.ok && p.detalhe && <p className="break-words text-base text-slate-800">{p.detalhe}</p>}
      {!p.ok && p.erro && <p className="break-words font-mono text-sm text-red-900">{p.erro}</p>}
    </li>
  )
}

export function VoiceQuickTest() {
  const fileId = useId()
  const phraseId = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [phrase, setPhrase] = useState(DEFAULT_PHRASE)
  const [busy, setBusy] = useState<'stt' | 'tts' | 'health' | null>(null)
  const [stt, setStt] = useState<Result | null>(null)
  const [tts, setTts] = useState<Result | null>(null)
  const [audioUrl, setAudioUrl] = useState('')
  const [health, setHealth] = useState<VoiceHealth | null>(null)
  const [healthError, setHealthError] = useState('')

  useEffect(
    () => () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    },
    [audioUrl]
  )

  const testStt = async () => {
    if (!file) {
      setStt({ tipo: 'erro', texto: 'Escolha um arquivo de áudio curto (WAV, MP3, OGG, WebM ou M4A).' })
      fileRef.current?.focus()
      return
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setStt({ tipo: 'erro', texto: `O arquivo passa de ${MAX_FILE_MB} MB. Use um trecho curto, de poucos segundos.` })
      return
    }
    setBusy('stt')
    setStt(null)
    const t0 = performance.now()
    try {
      const { text } = await transcribeVoiceReference(file, file.name)
      const ms = performance.now() - t0
      setStt({ tipo: 'ok', ms, texto: text ? `Texto: “${text}”` : 'O serviço respondeu, mas não ouviu fala no arquivo. Tente um áudio com voz mais alta.' })
    } catch (e) {
      setStt({ tipo: 'erro', texto: (e as Error).message })
    } finally {
      setBusy(null)
    }
  }

  const testTts = async () => {
    const text = phrase.trim()
    if (!text) {
      setTts({ tipo: 'erro', texto: 'Escreva uma frase para ouvir.' })
      return
    }
    setBusy('tts')
    setTts(null)
    const t0 = performance.now()
    try {
      const blob = await previewVoice({ text })
      const ms = performance.now() - t0
      const url = URL.createObjectURL(blob)
      setAudioUrl(url)
      setTts({ tipo: 'ok', ms, texto: 'Tocando a frase. Use o player abaixo para ouvir de novo.' })
      new Audio(url).play().catch(() => setTts({ tipo: 'ok', ms, texto: 'Fala gerada. Aperte o play abaixo para ouvir.' }))
    } catch (e) {
      setTts({ tipo: 'erro', texto: (e as Error).message })
    } finally {
      setBusy(null)
    }
  }

  const testBoth = async () => {
    setBusy('health')
    setHealth(null)
    setHealthError('')
    try {
      setHealth(await getVoiceHealth(phrase))
    } catch (e) {
      setHealthError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4" role="group" aria-labelledby="voz-teste-rapido">
      <h3 id="voz-teste-rapido" className="text-lg font-bold text-slate-900">
        Teste rápido da voz
      </h3>
      <p className="text-base text-slate-600">Confira os serviços depois de mudar um endereço ou a voz. Nada é guardado: o áudio só vai ao serviço e volta.</p>

      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <div>
          <label htmlFor={fileId} className="block text-base font-semibold text-slate-800">
            Arquivo de áudio curto
          </label>
          <input
            id={fileId}
            ref={fileRef}
            type="file"
            accept="audio/*,.wav,.mp3,.ogg,.webm,.m4a"
            onChange={e => {
              setFile(e.target.files?.[0] ?? null)
              setStt(null)
            }}
            className="peer sr-only"
          />
          <div className="mt-1 flex flex-wrap items-center gap-3 rounded-xl border-2 border-slate-300 bg-white p-2 peer-focus-visible:border-primary peer-focus-visible:ring-4 peer-focus-visible:ring-primary/30">
            <label htmlFor={fileId} className="cursor-pointer rounded-lg bg-slate-200 px-3 py-2 text-base font-semibold text-slate-900 hover:bg-slate-300">
              Escolher arquivo
            </label>
            <span className="min-w-0 break-all text-base text-slate-700" data-testid="voz-teste-arquivo">
              {file ? file.name : 'Nenhum arquivo escolhido'}
            </span>
          </div>
          <Button size="md" variant="secondary" className="mt-3" onClick={() => void testStt()} disabled={busy !== null}>
            {busy === 'stt' ? 'Transcrevendo…' : 'Testar transcrição'}
          </Button>
          {busy === 'stt' && (
            <p className="mt-2 flex items-center gap-2 text-base text-slate-600" role="status">
              <Spinner /> Enviando para a transcrição…
            </p>
          )}
          {stt && <ResultBox r={stt} testid="voz-teste-stt" />}
        </div>

        <div>
          <label htmlFor={phraseId} className="block text-base font-semibold text-slate-800">
            Frase para ouvir
          </label>
          <input id={phraseId} value={phrase} maxLength={200} onChange={e => setPhrase(e.target.value)} className={`mt-1 ${inputClass}`} />
          <Button size="md" variant="secondary" className="mt-3" onClick={() => void testTts()} disabled={busy !== null}>
            {busy === 'tts' ? 'Gerando a fala…' : 'Testar fala'}
          </Button>
          {busy === 'tts' && (
            <p className="mt-2 flex items-center gap-2 text-base text-slate-600" role="status">
              <Spinner /> Gerando a fala…
            </p>
          )}
          {tts && <ResultBox r={tts} testid="voz-teste-tts" />}
          {audioUrl && tts?.tipo === 'ok' && <audio controls src={audioUrl} className="mt-2 w-full" aria-label="Fala do teste" />}
        </div>
      </div>

      <div className="mt-6 border-t border-slate-200 pt-4">
        <p className="text-base text-slate-700">Ou teste os dois de uma vez: o servidor fala a frase acima e transcreve o que falou.</p>
        <Button size="md" variant="primary" className="mt-2" onClick={() => void testBoth()} disabled={busy !== null}>
          {busy === 'health' ? 'Testando…' : 'Testar os dois serviços'}
        </Button>
        {busy === 'health' && (
          <p className="mt-2 flex items-center gap-2 text-base text-slate-600" role="status">
            <Spinner /> Testando a fala e a transcrição…
          </p>
        )}
        {healthError && (
          <p role="alert" className="mt-3 rounded-xl border border-red-300 bg-red-50 p-3 text-base font-semibold text-red-900">
            {healthError}
          </p>
        )}
        {health && (
          <div
            role="status"
            data-testid="voz-teste-saude"
            className={`mt-3 rounded-xl border p-3 ${health.ok ? 'border-green-300 bg-green-50 text-green-900' : 'border-red-300 bg-red-50 text-red-900'}`}
          >
            <p className="text-lg font-bold">{health.ok ? 'Os dois serviços estão funcionando.' : 'Um dos serviços está com problema.'}</p>
            <ul className="divide-y divide-slate-200">
              <HealthPart nome="Fala" p={health.tts} />
              <HealthPart nome="Transcrição" p={health.stt} />
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
