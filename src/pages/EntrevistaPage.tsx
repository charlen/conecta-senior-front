/**
 * Entrevista guiada por voz (/comecar/entrevista) — Titan CS-1031:
 * CS-1046 (ouvir, gravar, conferir, regravar), CS-1047 (progresso, pular, continuar depois),
 * CS-1048 (digitar a qualquer momento), CS-1049 (acessibilidade 60+), CS-1050 (fim → revisão
 * das sugestões), CS-1062 (consentimento de voz), CS-1043 (áudio da pergunta pelo turno, com cache
 * no backend), CS-1044 (limites: tempo por resposta, tempo total, entrevistas por dia, áudio sem
 * som) e CS-1063 (retenção explicada no termo).
 *
 * Flow: consent (if not accepted) → POST /interview/sessions (resumes the open one) → for each
 * turn the agent speaks the question (GET /interview/sessions/:id/turn/audio, falling back to
 * POST /voice/synthesize on an older backend) and shows it in large text; the
 * person records (useGravador, same as /comecar/voz) → /voice/transcribe → checks/edits the
 * text → answer. When the session is `done`, finish → review_path.
 * Persona (CS-1038): a fresh session opens with the script's greeting (shown and spoken before
 * the first question); at the end the closing is shown and spoken while the suggestions are
 * prepared, and the page waits for it (max. 20 s) before going to the review.
 * All API calls: services/interviewApi and services/voiceApi.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../components/atoms/Button'
import { IconKeyboard, IconMic, IconVolume } from '../components/atoms/icons'
import { Alerta } from '../components/molecules/Alerta'
import { OnboardingTemplate } from '../components/templates/OnboardingTemplate'
import { useAuth } from '../contexts/AuthContext'
import { MENSAGENS_MICROFONE, useGravador } from '../hooks/useGravador'
import { DEFAULT_INTERVIEW_LIMITS, INTERVIEW_SUGGESTIONS_KEY, InterviewError, VOICE_TERM_VERSION, interviewApi, retentionText } from '../services/interviewApi'
import { VoiceError, voiceApi, type SynthesizeVoice } from '../services/voiceApi'
import type { AnswerSource, InterviewEndedBy, InterviewLimits, InterviewSession } from '../types/interview'
import { loginPathFor } from '../utils/session'

const PATH = '/comecar/entrevista'
/** Seconds before the automatic stop when the screen warns "faltam N segundos". */
const AVISO_FIM_S = 30

/** What the finishing screen says when a limit ended the questions early (CS-1044). */
const FIM_POR_LIMITE: Record<InterviewEndedBy, string> = {
  time_limit: 'Já conversamos bastante! Vamos preparar as sugestões com o que você contou até aqui.',
  turn_limit: 'Já temos bastante coisa! Vamos preparar as sugestões com o que você contou até aqui.'
}

/** "3 minutos", "1 minuto e 30 segundos", "45 segundos" */
function duracao(segundos: number): string {
  const m = Math.floor(segundos / 60)
  const s = segundos % 60
  const min = m === 1 ? '1 minuto' : `${m} minutos`
  const seg = s === 1 ? '1 segundo' : `${s} segundos`
  if (m && s) return `${min} e ${seg}`
  return m ? min : seg
}
/** Longest wait for the closing to be heard before the review opens. */
const MAX_DESPEDIDA_MS = 20 * 1000

type Fase = 'carregando' | 'consentimento' | 'entrevista' | 'finalizando' | 'erro'
type Modo = 'escolher' | 'gravando' | 'transcrevendo' | 'conferir' | 'digitando' | 'enviando'

const link = 'font-semibold text-primary underline underline-offset-4 hover:text-primary-dark focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 rounded'

function Girando() {
  return <span aria-hidden="true" className="inline-block w-7 h-7 border-4 border-slate-200 border-t-primary rounded-full motion-safe:animate-spin shrink-0" />
}

export default function EntrevistaPage() {
  const { isAuthenticated } = useAuth()
  const [fase, setFase] = useState<Fase>('carregando')
  const [erroFatal, setErroFatal] = useState<{ texto: string; semRoteiro: boolean; finalizar?: number } | null>(null)
  const [sessao, setSessao] = useState<InterviewSession | null>(null)
  const [modo, setModo] = useState<Modo>('escolher')
  const [rascunho, setRascunho] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  /** Greeting of the persona, said before the first question of a new session (CS-1038). */
  const [saudacao, setSaudacao] = useState('')
  /** Closing of the persona, shown while the suggestions are prepared. */
  const [despedida, setDespedida] = useState('')

  const [aceito, setAceito] = useState(false)
  const [faltaAceite, setFaltaAceite] = useState(false)
  const [salvandoAceite, setSalvandoAceite] = useState(false)
  const [versaoTermo, setVersaoTermo] = useState(VOICE_TERM_VERSION)
  const [limites, setLimites] = useState<InterviewLimits>(DEFAULT_INTERVIEW_LIMITS)
  const [fimPorLimite, setFimPorLimite] = useState<InterviewEndedBy | null>(null)
  /** About how many seconds are left before the recording stops by itself (30, 10 or null). */
  const [restante, setRestante] = useState<number | null>(null)
  const inicioGravacao = useRef(0)
  const relogio = useRef<ReturnType<typeof setInterval> | null>(null)
  /** How long the last recording took (sent with the voice answer, CS-1044). */
  const segundosGravados = useRef(0)

  const [tocando, setTocando] = useState(false)
  const [audioFalhou, setAudioFalhou] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioCache = useRef(new Map<string, string>())
  /** Voice profile and speed of the script's persona, sent with every /voice/synthesize (CS-1069). */
  const vozRef = useRef<SynthesizeVoice>({})

  const gravador = useGravador()
  const tituloRef = useRef<HTMLHeadingElement>(null)
  const textoRef = useRef<HTMLTextAreaElement>(null)
  /** Move focus to the question title after the next render (a new turn after an answer) */
  const focarTitulo = useRef(false)

  const irParaLogin = (expirada: boolean) => window.location.replace(loginPathFor(PATH, expirada))

  // ---- áudio da pergunta (POST /voice/synthesize) ----
  const pararAudio = useCallback(() => {
    audioRef.current?.pause()
    audioRef.current = null
    setTocando(false)
  }, [])

  /**
   * Audio of `texto`. With `sessaoTurno` (the text is exactly the current turn) the backend speaks the
   * turn (CS-1043, persistent cache for script questions); else, or on an older backend, /voice/synthesize.
   */
  const audioDe = async (texto: string, sessaoTurno?: number): Promise<Blob> => {
    const blob = sessaoTurno !== undefined ? await interviewApi.turnAudio(sessaoTurno) : null
    return blob ?? voiceApi.synthesize(texto, vozRef.current)
  }

  /** Speaks `texto`; `onFim` runs when the audio ends or could not play (used by the closing). */
  const ouvir = useCallback(
    async (texto: string, automatico = false, onFim?: () => void, sessaoTurno?: number) => {
      pararAudio()
      setAudioFalhou(false)
      let url = audioCache.current.get(texto)
      try {
        if (!url) {
          url = URL.createObjectURL(await audioDe(texto, sessaoTurno))
          audioCache.current.set(texto, url)
        }
      } catch (e) {
        onFim?.()
        if (e instanceof VoiceError && (e.kind === 'no_session' || e.kind === 'session_expired')) return irParaLogin(true)
        if (e instanceof InterviewError && (e.kind === 'no_session' || e.kind === 'session_expired')) return irParaLogin(true)
        setAudioFalhou(true)
        return
      }
      const audio = new Audio(url)
      audioRef.current = audio
      audio.onended = () => {
        if (audioRef.current === audio) setTocando(false)
        onFim?.()
      }
      setTocando(true)
      try {
        await audio.play()
      } catch (e) {
        if (audioRef.current === audio) setTocando(false)
        onFim?.()
        // The browser blocks sound that starts without a tap: the button is there to play it.
        if (!(automatico && (e as { name?: string })?.name === 'NotAllowedError')) setAudioFalhou(true)
      }
    },
    [pararAudio]
  )

  useEffect(() => {
    const cache = audioCache.current
    return () => {
      audioRef.current?.pause()
      cache.forEach(url => URL.revokeObjectURL(url))
      if (relogio.current) clearInterval(relogio.current)
    }
  }, [])

  // ---- sessão ----
  const tratarErro = (e: unknown, fatal: boolean) => {
    if (e instanceof InterviewError) {
      if (e.kind === 'no_session' || e.kind === 'session_expired') return irParaLogin(e.kind === 'session_expired')
      if (e.kind === 'consent_required') {
        setFase('consentimento')
        return
      }
      if (fatal) {
        setErroFatal({ texto: e.message, semRoteiro: e.kind === 'no_script' || e.kind === 'daily_limit' })
        setFase('erro')
        return
      }
      setErro(e.message)
      return
    }
    const texto = 'Algo deu errado do nosso lado. Tente de novo em alguns instantes.'
    if (fatal) {
      setErroFatal({ texto, semRoteiro: false })
      setFase('erro')
    } else setErro(texto)
  }

  /** Resolves when the closing was heard (or could not play), at most MAX_DESPEDIDA_MS. */
  const falarDespedida = (texto: string) =>
    new Promise<void>(resolve => {
      const timer = setTimeout(resolve, MAX_DESPEDIDA_MS)
      void ouvir(texto, true, () => {
        clearTimeout(timer)
        resolve()
      })
    })

  const finalizar = async (id: number, fala = '') => {
    pararAudio()
    setFase('finalizando')
    setErroFatal(null)
    setDespedida(fala.trim())
    const ouvida = fala.trim() ? falarDespedida(fala.trim()) : Promise.resolve()
    try {
      const r = await interviewApi.finish(id)
      await ouvida
      try {
        if (r.suggestions) sessionStorage.setItem(INTERVIEW_SUGGESTIONS_KEY, JSON.stringify(r.suggestions))
        else sessionStorage.removeItem(INTERVIEW_SUGGESTIONS_KEY)
      } catch {
        // Without storage the review page still opens; the person can create suggestions there.
      }
      window.location.href = r.review_path
    } catch (e) {
      if (e instanceof InterviewError && (e.kind === 'no_session' || e.kind === 'session_expired')) return irParaLogin(true)
      setErroFatal({ texto: e instanceof InterviewError ? e.message : 'Não conseguimos preparar as sugestões agora.', semRoteiro: false, finalizar: id })
      setFase('erro')
    }
  }

  const aplicar = (s: InterviewSession, foco = true) => {
    setSessao(s)
    setModo('escolher')
    setRascunho('')
    setErro(null)
    if (s.done || !s.turn) {
      setFimPorLimite(s.ended_by)
      setSaudacao('')
      void finalizar(s.id, s.persona.closing ?? '')
      return
    }
    setFase('entrevista')
    focarTitulo.current = foco
  }

  const comecar = async () => {
    setFase('carregando')
    try {
      const s = await interviewApi.start()
      // Fresh session (nothing answered yet): the interviewer greets before the first question.
      const nova = s.progress.answered === 0 && s.turn?.kind === 'question' && s.turn.followups_done === 0
      setSaudacao(nova ? (s.persona.greeting ?? '').trim() : '')
      aplicar(s, false)
    } catch (e) {
      tratarErro(e, true)
    }
  }

  useEffect(() => {
    if (!isAuthenticated) {
      irParaLogin(false)
      return
    }
    void interviewApi.limits().then(setLimites)
    interviewApi
      .getConsent()
      .then(c => {
        setVersaoTermo(c.term_version)
        if (c.accepted) void comecar()
        else setFase('consentimento')
      })
      .catch(e => tratarErro(e, true))
    // Runs once on open.
  }, [])

  // Declared before the effect that speaks, so the first turn already uses the persona's voice.
  useEffect(() => {
    vozRef.current = { voice: sessao?.persona.voice, speech_rate: sessao?.persona.speech_rate }
  }, [sessao?.persona.voice, sessao?.persona.speech_rate])

  // Speak each new turn once (the "Ouvir de novo" button replays it).
  const turno = fase === 'entrevista' ? sessao?.turn ?? null : null
  const chaveTurno = turno ? `${sessao?.id}|${turno.question_id}|${turno.kind}|${turno.followups_done}|${turno.text}` : ''
  /** What is spoken for this turn: greeting + question on the first turn, else the question. */
  const falaDoTurno = turno ? (saudacao ? `${saudacao} ${turno.text}` : turno.text) : ''
  useEffect(() => {
    if (turno && focarTitulo.current) {
      focarTitulo.current = false
      tituloRef.current?.focus()
    }
    if (turno) void ouvir(falaDoTurno, true, undefined, saudacao ? undefined : sessao?.id)
    // Only when the turn changes.
  }, [chaveTurno])

  // The text box gets the focus when it appears (checking the transcription or typing).
  useEffect(() => {
    if (modo === 'conferir' || modo === 'digitando') textoRef.current?.focus()
  }, [modo])

  const aceitar = async () => {
    if (!aceito) {
      setFaltaAceite(true)
      document.getElementById('voz-consentimento')?.focus()
      return
    }
    setSalvandoAceite(true)
    setErro(null)
    try {
      await interviewApi.acceptConsent(versaoTermo)
      await comecar()
    } catch (e) {
      tratarErro(e, false)
    } finally {
      setSalvandoAceite(false)
    }
  }

  // ---- resposta ----
  const pararRelogio = () => {
    if (relogio.current) clearInterval(relogio.current)
    relogio.current = null
    setRestante(null)
    segundosGravados.current = Math.min((Date.now() - inicioGravacao.current) / 1000, limites.max_answer_seconds)
  }

  const transcrever = async (blob: Blob) => {
    try {
      const { text } = await voiceApi.transcribe(blob)
      setRascunho(text)
      setModo('conferir')
    } catch (e) {
      if (e instanceof VoiceError && (e.kind === 'no_session' || e.kind === 'session_expired')) return irParaLogin(true)
      setErro(e instanceof VoiceError ? e.message : 'Não conseguimos entender o áudio agora. Tente gravar de novo.')
      setModo('escolher')
    }
  }

  const gravar = async () => {
    pararAudio()
    setErro(null)
    setAviso(null)
    const max = limites.max_answer_seconds
    const falha = await gravador.iniciar({
      maxMs: max * 1000,
      onParar: () => {
        pararRelogio()
        setModo('transcrevendo')
      },
      onAudio: blob => void transcrever(blob)
    })
    if (falha) {
      setErro(MENSAGENS_MICROFONE[falha])
      return
    }
    setModo('gravando')
    inicioGravacao.current = Date.now()
    if (relogio.current) clearInterval(relogio.current)
    relogio.current = setInterval(() => {
      const falta = Math.max(0, Math.ceil(max - (Date.now() - inicioGravacao.current) / 1000))
      // Only two announcements (30 s and 10 s left), so the screen reader is not read every second.
      setRestante(falta <= 10 ? 10 : falta <= AVISO_FIM_S ? AVISO_FIM_S : null)
    }, 1000)
  }

  const digitar = () => {
    pararAudio()
    setErro(null)
    setModo('digitando')
  }

  const enviar = async (origem: AnswerSource) => {
    if (!sessao) return
    const texto = rascunho.trim()
    if (!texto) {
      setErro(origem === 'voice' ? 'O texto ficou vazio. Grave de novo ou escreva sua resposta.' : 'Escreva sua resposta antes de enviar.')
      textoRef.current?.focus()
      return
    }
    const voltar = modo
    pararAudio()
    setErro(null)
    setModo('enviando')
    try {
      const s = await interviewApi.answer(sessao.id, texto, origem, origem === 'voice' ? segundosGravados.current : undefined)
      setSaudacao('')
      setAviso(s.turn?.kind === 'followup' ? null : 'Resposta guardada.')
      aplicar(s)
    } catch (e) {
      setModo(voltar)
      tratarErro(e, false)
    }
  }

  const pular = async () => {
    if (!sessao) return
    pararAudio()
    setErro(null)
    setModo('enviando')
    try {
      const s = await interviewApi.skip(sessao.id)
      setSaudacao('')
      setAviso('Pergunta pulada.')
      aplicar(s)
    } catch (e) {
      setModo('escolher')
      tratarErro(e, false)
    }
  }

  const continuarDepois = () => {
    pararAudio()
    window.location.href = '/meu-perfil'
  }

  // ---- telas ----
  const agente = sessao?.persona.agent_name || 'Lia'
  const intro = 'Uma conversa sobre a sua trajetória. Você ouve cada pergunta e responde falando ou digitando, do seu jeito.'

  if (fase === 'carregando' || fase === 'finalizando') {
    return (
      <OnboardingTemplate title="Entrevista por voz" intro={intro}>
        {fase === 'finalizando' && despedida && (
          <section aria-label={`${agente} se despede`} className="mb-6 rounded-3xl border-2 border-primary/30 bg-blue-50 p-5 md:p-7">
            <p className="text-lg font-semibold text-primary">{agente} diz:</p>
            <p className="mt-1 text-2xl md:text-3xl font-bold leading-snug text-text-primary">{despedida}</p>
          </section>
        )}
        <p role="status" className="flex items-center gap-4 text-xl text-text-primary">
          <Girando />
          {fase === 'carregando' ? 'Preparando a entrevista…' : 'Pronto! Estamos preparando as sugestões para o seu perfil…'}
        </p>
        {fase === 'finalizando' && fimPorLimite && <p className="mt-4 text-xl leading-relaxed text-text-primary">{FIM_POR_LIMITE[fimPorLimite]}</p>}
      </OnboardingTemplate>
    )
  }

  if (fase === 'erro' && erroFatal) {
    return (
      <OnboardingTemplate
        title="Entrevista por voz"
        intro={intro}
        footer={<Button variant="secondary" onClick={() => (window.location.href = '/comecar/metodo')}>Voltar</Button>}
      >
        <div role="alert">
          <Alerta tipo="erro" titulo={erroFatal.texto}>
            {erroFatal.semRoteiro ? (
              <p>
                <a href="/comecar/passo/1" className={link}>Preencher digitando</a>
              </p>
            ) : (
              <p>Suas respostas já estão guardadas.</p>
            )}
          </Alerta>
        </div>
        {!erroFatal.semRoteiro && (
          <Button
            variant="primary"
            className="mt-6"
            onClick={() => (erroFatal.finalizar !== undefined ? void finalizar(erroFatal.finalizar) : void comecar())}
          >
            Tentar de novo
          </Button>
        )}
      </OnboardingTemplate>
    )
  }

  if (fase === 'consentimento') {
    return (
      <OnboardingTemplate
        title="Entrevista por voz"
        intro={intro}
        footer={
          <div className="flex flex-col-reverse gap-4 md:flex-row md:justify-between">
            <Button variant="secondary" onClick={() => (window.location.href = '/comecar/metodo')}>Voltar</Button>
            <Button variant="primary" disabled={salvandoAceite} onClick={aceitar}>
              {salvandoAceite ? 'Começando…' : 'Começar a entrevista'}
            </Button>
          </div>
        }
      >
        <section aria-labelledby="consentimento-titulo" className="space-y-6">
          <h2 id="consentimento-titulo" className="text-2xl md:text-3xl font-bold text-text-primary">Antes de começar</h2>
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-5">
            <h3 className="text-xl md:text-2xl font-bold text-text-primary">Como usamos a sua voz</h3>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-xl leading-relaxed text-text-primary">
              <li>O microfone só liga quando você toca no botão de gravar.</li>
              <li>Usamos o áudio só para transformar sua fala em texto. Não guardamos a gravação.</li>
              <li>Cada resposta pode ter até {duracao(limites.max_answer_seconds)} de gravação.</li>
              <li>Você confere o texto antes de enviar cada resposta.</li>
              <li>Nada muda no seu perfil sem a sua revisão no final.</li>
            </ul>
          </div>
          <div className="rounded-2xl bg-slate-100 p-5">
            <h3 className="text-xl md:text-2xl font-bold text-text-primary">Suas respostas</h3>
            <p className="mt-2 text-xl leading-relaxed text-text-primary">
              Guardamos o texto das respostas para você continuar depois de onde parou. Uma inteligência artificial lê esse texto para sugerir melhorias no seu perfil, usando só o que você disse.
            </p>
            <p className="mt-3 text-xl leading-relaxed text-text-primary" data-testid="entrevista-retencao">
              {limites.transcript_retention_days > 0
                ? `O texto fica guardado por até ${retentionText(limites.transcript_retention_days)} depois da sua última resposta. `
                : 'O texto fica guardado até você apagar. '}
              Você pode apagar suas respostas quando quiser, em <a href="/meu-perfil#entrevista-respostas" className={link}>Meu perfil</a>.
              Saiba mais na <a href="/privacidade" className={link}>Política de Privacidade</a>.
            </p>
          </div>
          <div>
            <label
              htmlFor="voz-consentimento"
              className={`flex cursor-pointer items-start gap-4 rounded-2xl border-2 p-5 text-xl leading-relaxed text-text-primary focus-within:ring-4 focus-within:ring-primary/30 ${faltaAceite && !aceito ? 'border-red-700 bg-red-50' : 'border-slate-300 bg-white'}`}
            >
              <input
                id="voz-consentimento"
                type="checkbox"
                className="mt-1 h-7 w-7 shrink-0 accent-[#2563eb]"
                checked={aceito}
                aria-invalid={faltaAceite && !aceito}
                aria-describedby={faltaAceite && !aceito ? 'voz-consentimento-erro' : undefined}
                onChange={e => setAceito(e.target.checked)}
              />
              <span>Li e concordo em usar minha voz e minhas respostas nesta entrevista.</span>
            </label>
            {faltaAceite && !aceito && (
              <p id="voz-consentimento-erro" className="mt-3 text-xl font-semibold text-red-800">Marque a caixa acima para começar.</p>
            )}
          </div>
          {erro && <div role="alert"><Alerta tipo="erro">{erro}</Alerta></div>}
        </section>
      </OnboardingTemplate>
    )
  }

  if (!sessao || !turno) return null

  const { progress } = sessao
  const total = Math.max(progress.total, 1)
  const numero = Math.min(progress.answered + 1, total)
  const percentual = Math.round((Math.min(progress.answered, total) / total) * 100)
  const parte = progress.block_count > 0 ? `Parte ${Math.min(progress.block_index + 1, progress.block_count)} de ${progress.block_count}` : ''
  const detalhe = turno.kind === 'followup'
  const ocupado = modo === 'gravando' || modo === 'transcrevendo' || modo === 'enviando'

  return (
    <OnboardingTemplate
      title="Entrevista por voz"
      intro={intro}
      footer={
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <Button variant="secondary" disabled={modo === 'gravando' || modo === 'transcrevendo'} aria-describedby="continuar-depois-dica" onClick={continuarDepois}>
            Continuar depois
          </Button>
          <p id="continuar-depois-dica" className="text-lg text-text-secondary md:text-right md:max-w-sm">
            Suas respostas ficam guardadas. Quando voltar, continuamos de onde você parou.
          </p>
        </div>
      }
    >
      {/* Progresso (CS-1047) */}
      <div>
        <div className="flex flex-wrap justify-between gap-x-4 text-lg text-text-secondary">
          <span>{parte}{parte && turno.block_title ? ': ' : ''}<span className="font-semibold text-text-primary">{turno.block_title}</span></span>
          <span>{progress.answered} de {progress.total} respondidas</span>
        </div>
        <div
          role="progressbar"
          aria-label="Andamento da entrevista"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentual}
          aria-valuetext={`${progress.answered} de ${progress.total} perguntas respondidas`}
          className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200"
        >
          <div className="h-full bg-primary transition-all" style={{ width: `${percentual}%` }} />
        </div>
      </div>

      {/* Pergunta (CS-1046) */}
      <section aria-labelledby="pergunta-titulo" className="mt-6 rounded-3xl border-2 border-primary/30 bg-blue-50 p-5 md:p-7">
        <h2 id="pergunta-titulo" ref={tituloRef} tabIndex={-1} className="text-xl font-semibold text-text-secondary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 rounded">
          {detalhe ? `Pergunta ${numero} de ${total}: só mais um detalhe` : `Pergunta ${numero} de ${total}`}
        </h2>
        {saudacao && (
          <p className="mt-3 text-xl leading-relaxed text-text-primary" data-testid="entrevista-saudacao">
            {saudacao}
          </p>
        )}
        <div aria-live="polite" aria-atomic="true" data-testid="entrevista-turno">
          <p className="mt-3 text-lg font-semibold text-primary">{agent(agente, detalhe)}</p>
          <p className="mt-1 text-2xl md:text-3xl font-bold leading-snug text-text-primary">{turno.text}</p>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => (tocando ? pararAudio() : void ouvir(falaDoTurno, false, undefined, saudacao ? undefined : sessao.id))} disabled={modo === 'gravando'}>
            <IconVolume size={24} className="mr-2 inline-block align-middle" />
            <span className="align-middle">{tocando ? 'Parar o áudio' : 'Ouvir de novo'}</span>
          </Button>
          {audioFalhou && <p className="text-lg text-text-secondary">Não conseguimos tocar o áudio agora. A pergunta está escrita acima.</p>}
        </div>
      </section>

      {aviso && modo === 'escolher' && <p role="status" className="sr-only">{aviso}</p>}
      {erro && <div role="alert" className="mt-6"><Alerta tipo="erro">{erro}</Alerta></div>}

      {/* Resposta */}
      <div className="mt-8">
        {(modo === 'escolher' || modo === 'gravando' || modo === 'transcrevendo') && (
          <div className="flex flex-col items-center text-center">
            <button
              type="button"
              onClick={modo === 'gravando' ? gravador.parar : gravar}
              disabled={modo === 'transcrevendo'}
              aria-describedby="entrevista-microfone"
              className="group flex flex-col items-center gap-4 rounded-3xl p-2 cursor-pointer disabled:cursor-default focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/40"
            >
              <span className="relative flex items-center justify-center w-28 h-28 md:w-32 md:h-32">
                {modo === 'gravando' && (
                  <span aria-hidden="true" className="absolute inset-0 rounded-full bg-red-600/30 ring-8 ring-red-600/20 motion-safe:animate-ping" />
                )}
                <span
                  className={`relative flex items-center justify-center w-full h-full rounded-full text-white shadow-lg transition-all ${
                    modo === 'gravando'
                      ? 'bg-red-700 ring-8 ring-red-200'
                      : modo === 'transcrevendo'
                      ? 'bg-slate-500'
                      : 'bg-primary group-hover:bg-primary-dark group-active:scale-95 ring-8 ring-blue-100'
                  }`}
                >
                  {modo === 'transcrevendo' ? (
                    <span aria-hidden="true" className="w-12 h-12 border-4 border-white/40 border-t-white rounded-full motion-safe:animate-spin" />
                  ) : modo === 'gravando' ? (
                    <span aria-hidden="true" className="w-10 h-10 rounded-md bg-white" />
                  ) : (
                    <IconMic size={52} />
                  )}
                </span>
              </span>
              <span className="text-2xl font-bold text-text-primary">
                {modo === 'gravando' ? 'Terminei de falar' : modo === 'transcrevendo' ? 'Escrevendo o que você disse…' : 'Responder falando'}
              </span>
            </button>
            <p
              id="entrevista-microfone"
              role="status"
              className={`mt-2 min-h-[1.75rem] ${modo === 'gravando' && restante !== null ? 'text-xl font-bold text-red-800' : 'text-lg text-text-secondary'}`}
            >
              {modo === 'gravando'
                ? restante !== null
                  ? `Faltam menos de ${duracao(restante)}. A gravação para sozinha no fim do tempo.`
                  : 'O microfone está ligado. Fale com calma e toque no botão quando terminar.'
                : modo === 'transcrevendo'
                ? 'Aguarde um momento.'
                : `Toque no microfone e fale (até ${duracao(limites.max_answer_seconds)}). Você confere o texto antes de enviar.`}
            </p>
          </div>
        )}

        {modo === 'conferir' && (
          <section aria-labelledby="conferir-titulo" className="rounded-2xl border-2 border-primary/30 bg-white p-5">
            <h2 id="conferir-titulo" className="text-2xl font-bold text-text-primary">O que entendemos</h2>
            <label htmlFor="entrevista-resposta" className="mt-2 block text-lg text-text-secondary">
              Confira o texto. Se alguma palavra saiu errada, corrija aqui mesmo.
            </label>
            <textarea
              id="entrevista-resposta"
              ref={textoRef}
              value={rascunho}
              onChange={e => setRascunho(e.target.value)}
              rows={4}
              className="mt-3 w-full p-5 text-xl leading-relaxed bg-white border-2 border-slate-300 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/30 focus:border-primary"
            />
            <div className="mt-4 flex flex-col gap-3 md:flex-row-reverse md:justify-start">
              <Button variant="primary" onClick={() => void enviar('voice')}>Está certo, enviar</Button>
              <Button variant="secondary" onClick={gravar}>
                <IconMic size={24} className="mr-2 inline-block align-middle" />
                <span className="align-middle">Gravar de novo</span>
              </Button>
            </div>
          </section>
        )}

        {modo === 'digitando' && (
          <section aria-labelledby="digitar-titulo" className="rounded-2xl border-2 border-slate-200 bg-white p-5">
            <h2 id="digitar-titulo" className="text-2xl font-bold text-text-primary">Responder digitando</h2>
            <label htmlFor="entrevista-resposta" className="mt-2 block text-lg text-text-secondary">Sua resposta</label>
            <textarea
              id="entrevista-resposta"
              ref={textoRef}
              value={rascunho}
              onChange={e => setRascunho(e.target.value)}
              rows={5}
              className="mt-3 w-full p-5 text-xl leading-relaxed bg-white border-2 border-slate-300 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/30 focus:border-primary"
            />
            <div className="mt-4 flex flex-col gap-3 md:flex-row-reverse md:justify-start">
              <Button variant="primary" onClick={() => void enviar('text')}>Enviar resposta</Button>
              <Button variant="secondary" onClick={gravar}>
                <IconMic size={24} className="mr-2 inline-block align-middle" />
                <span className="align-middle">Prefiro falar</span>
              </Button>
            </div>
          </section>
        )}

        {modo === 'enviando' && (
          <p role="status" className="flex items-center justify-center gap-4 text-xl text-text-primary">
            <Girando /> Guardando sua resposta…
          </p>
        )}

        {/* Digitar a qualquer momento (CS-1048) e pular (CS-1047) */}
        {(modo === 'escolher' || modo === 'conferir') && (
          <div className="mt-6 flex flex-col gap-3 md:flex-row md:justify-center">
            {modo === 'escolher' && (
              <Button variant="secondary" disabled={ocupado} onClick={digitar}>
                <IconKeyboard size={24} className="mr-2 inline-block align-middle" />
                <span className="align-middle">Prefiro digitar</span>
              </Button>
            )}
            {turno.optional && (
              <Button variant="secondary" disabled={ocupado} onClick={pular}>
                Pular esta pergunta
              </Button>
            )}
          </div>
        )}
      </div>
    </OnboardingTemplate>
  )
}

function agent(nome: string, detalhe: boolean) {
  return detalhe ? `${nome} quer saber um pouco mais:` : `${nome} pergunta:`
}
