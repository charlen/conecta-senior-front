/**
 * "Testar uma pergunta" in the script editor (CS-1036): pick a question, listen to it, answer
 * by typing or recording (Whisper transcription) and see what the AI would do in the real
 * interview: sufficient or not and why, the follow-up, the profile items it would extract and,
 * folded, the exact prompts. Works on drafts with unsaved changes; nothing is saved.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../atoms/Button'
import { Spinner } from '../atoms/Spinner'
import { Alerta } from '../molecules/Alerta'
import { MENSAGENS_MICROFONE, useGravador } from '../../hooks/useGravador'
import { useAudioPlayer } from '../../hooks/useAudioPlayer'
import { previewVoice, testTurn, transcribeVoiceReference, type TestTurnExchange, type TestTurnResult, type VoiceProfile } from '../../services/adminApi'
import type { Persona, ScriptBlock } from '../../types/interviewScript'

const MAX_RECORDING_MS = 3 * 60 * 1000

const CAMPOS: Record<string, string> = { summary: 'Resumo profissional', headline: 'Profissão (título)', skills: 'Habilidades' }
const campoLabel = (campo: string) => {
  const m = /^experiences\[(\d+)\]\.description$/.exec(campo)
  return m ? `Descrição da experiência ${Number(m[1]) + 1}` : CAMPOS[campo] ?? campo
}

type Props = {
  scriptId: number
  persona: Persona
  blocks: ScriptBlock[]
  voices: VoiceProfile[] | null
}

type Option = { id: string; label: string; text: string; group: string }

export function ScriptTestPanel({ scriptId, persona, blocks, voices }: Props) {
  const options = useMemo<Option[]>(
    () =>
      blocks.flatMap((b, bi) =>
        b.questions
          .filter(q => q.id.trim() && q.text.trim())
          .map((q, qi) => ({
            id: q.id,
            text: q.text.trim(),
            group: `Bloco ${bi + 1}: ${b.title.trim() || 'sem título'}`,
            label: `${qi + 1}. ${q.text.trim()}${!b.enabled || !q.enabled ? ' (desativada)' : ''}`
          }))
      ),
    [blocks]
  )
  const [questionId, setQuestionId] = useState('')
  const [answer, setAnswer] = useState('')
  const [source, setSource] = useState<'text' | 'voice'>('text')
  const [history, setHistory] = useState<TestTurnExchange[]>([])
  const [asked, setAsked] = useState('')
  const [result, setResult] = useState<TestTurnResult | null>(null)
  const [busy, setBusy] = useState<null | 'test' | 'recording' | 'transcribing'>(null)
  const [error, setError] = useState('')
  const gravador = useGravador()
  const player = useAudioPlayer()
  const resultRef = useRef<HTMLDivElement>(null)
  const answerRef = useRef<HTMLTextAreaElement>(null)

  const selected = options.find(o => o.id === questionId) ?? options[0]
  const currentAsked = asked || selected?.text || ''
  useEffect(() => {
    if (result) resultRef.current?.focus()
  }, [result])

  const restart = (id = questionId) => {
    player.stop()
    setQuestionId(id)
    setHistory([])
    setAsked('')
    setAnswer('')
    setSource('text')
    setResult(null)
    setError('')
  }

  const voice = voices?.find(v => v.id === persona.voice)
  const listen = () => {
    const key = `q:${persona.voice}:${persona.speech_rate}:${currentAsked}`
    if (player.playing === key) return player.stop()
    setError('')
    player.play(key, () => previewVoice({ text: currentAsked, profile: voice, speech_rate: persona.speech_rate })).catch(e =>
      setError(e instanceof Error && e.name !== 'NotAllowedError' ? e.message : 'Não foi possível tocar a pergunta.')
    )
  }

  const record = async () => {
    if (busy === 'recording') return gravador.parar()
    player.stop()
    setError('')
    const fail = await gravador.iniciar({
      maxMs: MAX_RECORDING_MS,
      onParar: () => setBusy('transcribing'),
      onAudio: async blob => {
        try {
          const { text } = await transcribeVoiceReference(blob, blob.type.includes('mp4') ? 'resposta.m4a' : 'resposta.webm')
          setAnswer(text)
          setSource('voice')
          answerRef.current?.focus()
        } catch (e) {
          setError((e as Error).message)
        } finally {
          setBusy(null)
        }
      }
    })
    if (fail) setError(MENSAGENS_MICROFONE[fail])
    else setBusy('recording')
  }

  const run = async () => {
    if (!selected) return
    if (!answer.trim()) {
      setError('Escreva ou grave uma resposta para testar.')
      answerRef.current?.focus()
      return
    }
    player.stop()
    setBusy('test')
    setError('')
    try {
      const r = await testTurn(scriptId, { question_id: selected.id, answer: answer.trim(), source, asked: currentAsked, history, persona, blocks })
      setResult(r)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  /** Simulates the next turn: the answer goes to the history and the follow-up becomes the question. */
  const answerFollowup = () => {
    if (!result) return
    setHistory(h => [...h, { asked: currentAsked, answer: result.answer }])
    setAsked(result.next.followup_text)
    setAnswer('')
    setSource('text')
    setResult(null)
    answerRef.current?.focus()
  }

  if (options.length === 0) {
    return <p className="mt-3 text-base text-slate-600">Escreva pelo menos uma pergunta para poder testar.</p>
  }

  const groups = [...new Set(options.map(o => o.group))]
  return (
    <div className="mt-4 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="teste-pergunta" className="text-base font-semibold text-slate-800">
          Pergunta para testar
        </label>
        <select
          id="teste-pergunta"
          value={selected?.id ?? ''}
          onChange={e => restart(e.target.value)}
          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:outline-none focus:ring-4 focus:ring-primary/30"
        >
          {groups.map(g => (
            <optgroup key={g} label={g}>
              {options
                .filter(o => o.group === g)
                .map(o => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </div>

      {history.length > 0 && (
        <ol aria-label="Conversa até aqui" className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3">
          {history.map((h, i) => (
            <li key={i} className="text-base">
              <p className="text-slate-700">
                <strong>{persona.agent_name.trim() || 'Entrevistadora'}:</strong> “{h.asked}”
              </p>
              <p className="text-slate-900">
                <strong>Candidato:</strong> “{h.answer}”
              </p>
            </li>
          ))}
        </ol>
      )}

      <div className="rounded-xl border-2 border-primary/30 bg-blue-50 p-4">
        <p className="text-lg font-semibold text-primary-dark">
          {history.length > 0 ? `${persona.agent_name.trim() || 'A entrevistadora'} pergunta (aprofundamento ${history.length}):` : `${persona.agent_name.trim() || 'A entrevistadora'} pergunta:`}
        </p>
        <p className="mt-1 text-lg font-bold text-slate-900" data-testid="teste-perguntado">
          {currentAsked}
        </p>
        <Button size="md" variant="secondary" className="mt-3" disabled={player.loading !== null} onClick={listen}>
          {player.loading ? 'Gerando a fala…' : player.playing ? 'Parar' : 'Ouvir a pergunta'}
        </Button>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="teste-resposta" className="text-base font-semibold text-slate-800">
          Resposta do candidato (simulada)
        </label>
        <p id="teste-resposta-dica" className="text-lg text-slate-600">
          Escreva como uma pessoa responderia, ou grave falando. Nada vai para nenhum perfil.
        </p>
        <textarea
          id="teste-resposta"
          ref={answerRef}
          rows={3}
          aria-describedby="teste-resposta-dica"
          value={answer}
          disabled={busy === 'recording' || busy === 'transcribing'}
          onChange={e => {
            setAnswer(e.target.value)
            if (!e.target.value.trim()) setSource('text')
          }}
          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:outline-none focus:ring-4 focus:ring-primary/30 disabled:bg-slate-50"
        />
        {source === 'voice' && <p className="text-lg text-slate-600">Texto vindo da gravação. Confira e corrija se precisar.</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="md" variant="secondary" disabled={busy === 'test' || busy === 'transcribing'} onClick={record}>
          {busy === 'recording' ? 'Terminei de falar' : busy === 'transcribing' ? 'Transcrevendo…' : 'Gravar resposta'}
        </Button>
        <Button size="md" variant="primary" disabled={busy !== null} onClick={run}>
          {busy === 'test' ? 'Perguntando à IA…' : 'Testar resposta'}
        </Button>
        {(history.length > 0 || result) && (
          <Button size="md" variant="secondary" disabled={busy !== null} onClick={() => restart()}>
            Recomeçar esta pergunta
          </Button>
        )}
      </div>
      <p role="status" className="sr-only">
        {busy === 'recording' ? 'Gravando. Toque em Terminei de falar quando acabar.' : busy === 'test' ? 'Perguntando à IA.' : ''}
      </p>
      {busy === 'test' && (
        <p className="flex items-center gap-3 text-base text-slate-700">
          <Spinner /> A IA está avaliando a resposta. Isso pode levar alguns segundos.
        </p>
      )}
      {error && (
        <div role="alert">
          <Alerta tipo="erro">{error}</Alerta>
        </div>
      )}

      {result && (
        <div ref={resultRef} tabIndex={-1} aria-label="Resultado do teste" role="region" className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 focus:outline-none focus:ring-4 focus:ring-primary/30">
          {!result.ai_available && (
            <Alerta tipo="info" titulo="A IA não respondeu agora">
              Na entrevista de verdade, a resposta seria aceita e a próxima pergunta viria. Os prompts abaixo mostram o que seria enviado.
            </Alerta>
          )}
          {result.evaluation && (
            <section aria-labelledby="teste-avaliacao">
              <h3 id="teste-avaliacao" className="text-lg font-bold text-slate-900">
                Avaliação da IA
              </h3>
              <p className={`mt-2 inline-flex rounded-full px-3 py-1 text-base font-bold ${result.evaluation.sufficient ? 'bg-green-100 text-green-900' : 'bg-amber-100 text-amber-900'}`}>
                {result.evaluation.sufficient ? '✓ Resposta suficiente' : 'Faltou algo'}
              </p>
              {result.evaluation.reason && result.evaluation.reason.toLowerCase() !== 'ok' && (
                <p className="mt-2 text-base text-slate-800">
                  <strong>Motivo:</strong> {result.evaluation.reason}
                </p>
              )}
            </section>
          )}

          <section aria-labelledby="teste-proximo">
            <h3 id="teste-proximo" className="text-lg font-bold text-slate-900">
              O que a entrevistadora faria
            </h3>
            <p className="mt-1 text-base text-slate-700">{result.next.note}</p>
            {result.next.action === 'followup' && (
              <>
                <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-lg text-slate-900">“{result.next.followup_text}”</p>
                <p className="mt-1 text-lg text-slate-600">
                  Aprofundamento {result.next.followups_done} de {result.next.max_followups} permitidos nesta pergunta.
                  {result.evaluation?.generated_followup && result.evaluation.generated_followup !== result.next.followup_text && ' A frase da IA foi trocada pela sugestão do roteiro (era longa demais ou tocava em idade).'}
                </p>
                <Button size="md" variant="secondary" className="mt-3" onClick={answerFollowup}>
                  Responder a este aprofundamento
                </Button>
              </>
            )}
          </section>

          <section aria-labelledby="teste-extracao">
            <h3 id="teste-extracao" className="text-lg font-bold text-slate-900">
              O que iria para o perfil
            </h3>
            <p className="text-lg text-slate-600">Sugestões que o candidato veria no fim (com um perfil vazio). Ele decide o que fica.</p>
            {!result.extraction.available ? (
              <p className="mt-2 text-base text-slate-700">A IA não respondeu a esta parte agora.</p>
            ) : result.extraction.items.length === 0 ? (
              <p className="mt-2 text-base text-slate-700">Nenhuma sugestão: a resposta não trouxe informação nova para o perfil.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {result.extraction.items.map(i => (
                  <li key={i.campo} className="rounded-xl border border-slate-200 p-3">
                    <p className="text-lg font-bold uppercase tracking-wide text-slate-600">{campoLabel(i.campo)}</p>
                    <p className="mt-1 text-base text-slate-900">{i.sugerido}</p>
                    {i.explicacao && <p className="mt-1 text-lg text-slate-600">{i.explicacao}</p>}
                    {i.bloqueada && <p className="mt-1 text-lg font-semibold text-red-800">Bloqueada pela checagem de fatos: {i.motivo_bloqueio || 'cita algo que a pessoa não disse.'}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <details className="rounded-xl bg-slate-50 p-3">
            <summary className="cursor-pointer text-base font-semibold text-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 rounded">
              Ver o prompt enviado à IA (para quem ajusta o sistema)
            </summary>
            {result.provider && (
              <p className="mt-2 text-lg text-slate-600">
                Respondido por {result.provider}
                {result.model && ` (${result.model})`}.
              </p>
            )}
            {result.prompts.map(p => (
              <div key={p.kind} className="mt-3">
                <p className="text-lg font-bold text-slate-800">
                  {p.kind === 'evaluation' ? 'Avaliação e aprofundamento' : 'Extração para o perfil'} · {p.version}
                </p>
                <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-white p-2 text-base text-slate-800 border border-slate-200">
                  {p.system}
                  {'\n\n---\n\n'}
                  {p.user}
                </pre>
              </div>
            ))}
          </details>
        </div>
      )}
    </div>
  )
}
