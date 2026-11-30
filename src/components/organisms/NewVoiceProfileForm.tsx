/**
 * "Cadastrar nova voz" (CS-1069): the reference audio FILE (no browser recording, by the
 * product owner's decision) and the exact text spoken in it, both required. Whisper can
 * pre-fill the text on request (to be checked word by word); a name; and whether to start
 * using it right away.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../atoms/Button'
import { AdminApiError, createVoiceProfile, transcribeVoiceReference, type VoiceProfile } from '../../services/adminApi'

export const MAX_REFERENCE_BYTES = 10 * 1024 * 1024
const ACCEPTED_EXTENSIONS = ['wav', 'webm', 'mp3', 'm4a', 'mp4', 'ogg', 'oga', 'opus']


type Picked = { blob: Blob; fileName: string; label: string }
type Errors = Partial<Record<'name' | 'audio' | 'ref_text', string>>

const inputClass = (error?: string) =>
  `min-h-[48px] w-full rounded-xl border bg-white px-3 py-2.5 text-base text-slate-900 focus:outline-none focus:ring-4 focus:ring-primary/30 ${error ? 'border-red-600' : 'border-slate-300'}`

function sizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Client checks before sending a file; the server still checks the duration (3–30 s). */
export function checkReferenceFile(file: { name: string; type: string; size: number }): string {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!file.type.startsWith('audio/') && !ACCEPTED_EXTENSIONS.includes(ext)) return 'Escolha um arquivo de áudio (WAV, MP3, M4A, OGG ou WebM).'
  if (file.size > MAX_REFERENCE_BYTES) return 'O arquivo passa de 10 MB. Use um trecho de 5 a 20 segundos.'
  if (file.size === 0) return 'O arquivo está vazio.'
  return ''
}

export function NewVoiceProfileForm({ onSaved, onCancel }: { onSaved: (p: VoiceProfile) => void; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [refText, setRefText] = useState('')
  const [picked, setPicked] = useState<Picked | null>(null)
  const [activate, setActivate] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [error, setError] = useState('')
  const [transcribing, setTranscribing] = useState(false)
  const [transcribed, setTranscribed] = useState(false)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)

  const previewUrl = useMemo(() => (picked ? URL.createObjectURL(picked.blob) : ''), [picked])
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])
  useEffect(() => nameRef.current?.focus(), [])

  const choose = (p: Picked | null) => {
    setPicked(p)
    setTranscribed(false)
    setErrors(e => ({ ...e, audio: undefined }))
    setError('')
  }

  const onFile = (file: File | undefined) => {
    if (!file) return choose(null)
    const problem = checkReferenceFile(file)
    if (problem) {
      choose(null)
      if (fileRef.current) fileRef.current.value = ''
      setErrors(e => ({ ...e, audio: problem }))
      return
    }
    choose({ blob: file, fileName: file.name, label: `${file.name} (${sizeLabel(file.size)})` })
  }

  const transcribe = async () => {
    if (!picked) return setErrors(e => ({ ...e, audio: 'Escolha o arquivo de áudio primeiro.' }))
    setTranscribing(true)
    setError('')
    try {
      const { text } = await transcribeVoiceReference(picked.blob, picked.fileName)
      if (!text) {
        setErrors(e => ({ ...e, ref_text: 'Não ouvimos fala no áudio. Confira o arquivo ou escreva o texto.' }))
      } else {
        setRefText(text)
        setTranscribed(true)
        setErrors(e => ({ ...e, ref_text: undefined }))
        textRef.current?.focus()
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setTranscribing(false)
    }
  }

  const save = async () => {
    const next: Errors = {}
    if (!name.trim()) next.name = 'Dê um nome para reconhecer esta voz. Ex.: Lia calma.'
    if (!picked) next.audio = 'Escolha o arquivo de áudio de referência.'
    if (!refText.trim()) next.ref_text = 'Escreva exatamente o que foi falado no áudio.'
    setErrors(next)
    setError('')
    if (Object.keys(next).length > 0 || !picked) {
      if (next.name) nameRef.current?.focus()
      else if (next.ref_text && !next.audio) textRef.current?.focus()
      return
    }
    setSaving(true)
    try {
      const p = await createVoiceProfile({ name: name.trim(), ref_text: refText.trim(), audio: picked.blob, fileName: picked.fileName, activate })
      onSaved(p)
    } catch (e) {
      const code = e instanceof AdminApiError ? e.code : ''
      if (code === 'invalid_audio_duration' || code === 'invalid_audio' || code === 'audio_too_large') setErrors({ audio: (e as Error).message })
      else setError((e as Error).message)
      setSaving(false)
    }
  }

  const described = (id: string, err?: string, hint = true) => [hint ? `${id}-dica` : '', err ? `${id}-erro` : ''].filter(Boolean).join(' ') || undefined
  const fieldError = (id: string, err?: string) =>
    err ? (
      <p id={`${id}-erro`} className="text-sm font-semibold text-red-700">
        {err}
      </p>
    ) : null

  return (
    <form
      aria-labelledby="nova-voz-titulo"
      noValidate
      onSubmit={e => {
        e.preventDefault()
        void save()
      }}
      className="mt-4 flex flex-col gap-5 rounded-2xl border-2 border-primary/30 bg-white p-4 md:p-5"
    >
      <h3 id="nova-voz-titulo" className="text-xl font-bold text-slate-900">
        Cadastrar nova voz
      </h3>

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
        <p className="text-base font-bold text-slate-900">Como gravar uma boa referência</p>
        <ul className="mt-2 list-disc pl-5 text-base text-slate-800">
          <li>De 5 a 20 segundos de fala (o sistema aceita de 3 a 30).</li>
          <li>Ambiente silencioso, sem música, eco ou outras vozes.</li>
          <li>Fala natural, no ritmo e no tom que a entrevistadora deve ter.</li>
          <li>O texto abaixo precisa ser exatamente o que foi dito, palavra por palavra.</li>
        </ul>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="nova-voz-nome" className="text-base font-semibold text-slate-800">
          Nome da voz
        </label>
        <p id="nova-voz-nome-dica" className="text-sm text-slate-600">
          Só aparece no painel. Ex.: Lia calma.
        </p>
        <input
          ref={nameRef}
          id="nova-voz-nome"
          type="text"
          value={name}
          maxLength={80}
          onChange={e => {
            setName(e.target.value)
            if (errors.name) setErrors(x => ({ ...x, name: undefined }))
          }}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={described('nova-voz-nome', errors.name)}
          className={`${inputClass(errors.name)} md:max-w-md`}
        />
        {fieldError('nova-voz-nome', errors.name)}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="nova-voz-arquivo" className="text-base font-semibold text-slate-800">
          Arquivo de áudio de referência
        </label>
        <p id="nova-voz-arquivo-dica" className="text-sm text-slate-600">
          WAV, MP3, M4A, OGG ou WebM, até 10 MB.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            id="nova-voz-arquivo"
            type="file"
            accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm"
            onChange={e => onFile(e.target.files?.[0])}
            aria-invalid={errors.audio ? true : undefined}
            aria-describedby={described('nova-voz-arquivo', errors.audio)}
            className="peer sr-only"
          />
          <label
            htmlFor="nova-voz-arquivo"
            className={`inline-flex min-h-[48px] cursor-pointer items-center rounded-xl border bg-white px-5 text-base font-semibold text-slate-700 shadow-sm hover:bg-slate-50 peer-focus-visible:ring-4 peer-focus-visible:ring-primary/30 ${errors.audio ? 'border-red-600' : 'border-slate-300'}`}
          >
            {picked ? 'Trocar arquivo' : 'Escolher arquivo'}
          </label>
          {!picked && <span className="text-base text-slate-600">Nenhum arquivo escolhido.</span>}
        </div>
        {errors.audio && (
          <p id="nova-voz-arquivo-erro" role="alert" className="text-sm font-semibold text-red-700">
            {errors.audio}
          </p>
        )}
        {picked && (
          <div className="mt-2 flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-base text-slate-800">
              <strong>Arquivo escolhido:</strong> {picked.label}
            </p>
            <audio controls src={previewUrl} className="w-full max-w-md" aria-label="Ouvir o arquivo escolhido" />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="nova-voz-texto" className="text-base font-semibold text-slate-800">
          Texto falado no áudio
        </label>
        <p id="nova-voz-texto-dica" className="text-sm text-slate-600">
          Exatamente o que foi dito, com a mesma pontuação de uma frase falada. Se o texto não bater com o áudio, a voz sai estranha.
        </p>
        <textarea
          ref={textRef}
          id="nova-voz-texto"
          rows={3}
          value={refText}
          onChange={e => {
            setRefText(e.target.value)
            if (errors.ref_text) setErrors(x => ({ ...x, ref_text: undefined }))
          }}
          aria-invalid={errors.ref_text ? true : undefined}
          aria-describedby={[described('nova-voz-texto', errors.ref_text), transcribed ? 'nova-voz-conferir' : ''].filter(Boolean).join(' ')}
          className={inputClass(errors.ref_text)}
        />
        {fieldError('nova-voz-texto', errors.ref_text)}
        {transcribed && (
          <p id="nova-voz-conferir" role="status" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-base text-amber-950">
            <strong>Confira palavra por palavra.</strong> A transcrição automática pode errar nomes, números e pontuação. Ouça o arquivo acima e corrija o texto se precisar.
          </p>
        )}
        <div>
          <Button type="button" size="md" variant="secondary" className="mt-1" disabled={!picked || transcribing} onClick={() => void transcribe()}>
            {transcribing ? 'Transcrevendo…' : 'Preencher com a transcrição'}
          </Button>
          <p className="mt-1 text-sm text-slate-600">Opcional: transcreve o arquivo enviado. O texto continua obrigatório e você pode editar.</p>
        </div>
      </div>

      <label className="inline-flex min-h-[48px] items-center gap-2 text-base font-semibold text-slate-800 cursor-pointer">
        <input type="checkbox" checked={activate} onChange={e => setActivate(e.target.checked)} className="h-5 w-5 accent-primary" />
        Usar esta voz na entrevista assim que salvar
      </label>

      {error && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-base font-semibold text-red-900">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="md" variant="primary" disabled={saving}>
          {saving ? 'Salvando…' : 'Salvar voz'}
        </Button>
        <Button type="button" size="md" variant="secondary" disabled={saving} onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
