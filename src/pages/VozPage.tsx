import { useRef, useState, type ReactNode } from 'react'
import { Button } from '../components/atoms/Button'
import { IconBriefcase, IconCheckCircle, IconClock, IconLock, IconMic } from '../components/atoms/icons'
import { Alerta } from '../components/molecules/Alerta'
import { OnboardingTemplate } from '../components/templates/OnboardingTemplate'
import { useAuth } from '../contexts/AuthContext'
import { VOICE_MESSAGES, VoiceError, pickRecorderMimeType, voiceApi } from '../services/voiceApi'
import { loginPathFor } from '../utils/session'

type Estado = 'pronto' | 'gravando' | 'processando'

const RECORDING_MS = 5000

const ROTULO: Record<Estado, string> = {
  pronto: 'Toque para começar a falar',
  gravando: 'Gravando… pode falar',
  processando: 'Escrevendo o que você disse…'
}

const DICAS: { icone: ReactNode; titulo: string; texto: string }[] = [
  { icone: <IconClock size={24} />, titulo: 'Fale com calma', texto: 'Não tem pressa. Se quiser, grave de novo.' },
  { icone: <IconBriefcase size={24} />, titulo: 'Conte onde trabalhou e o que fazia', texto: 'Diga a empresa, o cargo e o que você fazia no dia a dia.' },
  { icone: <IconCheckCircle size={24} />, titulo: 'Você pode revisar antes de salvar', texto: 'Nada é salvo sem você conferir.' }
]

export default function VozPage() {
  const { isAuthenticated } = useAuth()
  const [transcricao, setTranscricao] = useState('')
  const [resposta, setResposta] = useState('')
  const [estado, setEstado] = useState<Estado>('pronto')
  const [erro, setErro] = useState<string | null>(null)
  // /voice/* needs a session; onboarding opens without one, so the screen asks to log in.
  const [semSessao, setSemSessao] = useState<'no_session' | 'session_expired' | null>(isAuthenticated ? null : 'no_session')
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)

  const processar = async (blob: Blob) => {
    try {
      const { text } = await voiceApi.transcribe(blob)
      setTranscricao(text)
      setResposta('')
      // The reply is a nicety: if it fails, the transcription stays and Continuar works.
      try {
        setResposta((await voiceApi.talk(text)).response)
      } catch {
        setResposta('')
      }
    } catch (e) {
      if (e instanceof VoiceError && (e.kind === 'no_session' || e.kind === 'session_expired')) setSemSessao(e.kind)
      else setErro(e instanceof VoiceError ? e.message : 'Não conseguimos entender o áudio agora. Tente gravar de novo.')
    } finally {
      setEstado('pronto')
    }
  }

  const iniciar = async () => {
    setErro(null)
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setErro('Não conseguimos usar o microfone. Permita o acesso ao microfone no navegador e tente de novo.')
      return
    }
    const mimeType = pickRecorderMimeType()
    let recorder: MediaRecorder
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
    } catch {
      setErro('Este navegador não consegue gravar áudio. Tente pelo Chrome ou pelo Safari atualizado, ou preencha digitando.')
      return
    }
    const chunks: Blob[] = []
    recorder.ondataavailable = e => {
      if (e.data && e.data.size > 0) chunks.push(e.data)
    }
    recorder.onstop = () => {
      stream.getTracks?.().forEach(track => track.stop())
      // The real format: what the recorder used, else what we asked for, else the chunk's own type.
      const type = recorder.mimeType || mimeType || chunks[0]?.type || 'audio/webm'
      void processar(new Blob(chunks, { type }))
    }
    recorder.start()
    mediaRecorderRef.current = recorder
    setEstado('gravando')
    setTimeout(() => {
      setEstado('processando')
      recorder.stop()
    }, RECORDING_MS)
  }

  const ocupado = estado !== 'pronto' || semSessao !== null
  const podeContinuar = transcricao.trim() !== ''

  return (
    <OnboardingTemplate
      title="Preencher por voz"
      intro="Fale sobre sua experiência e formação. Nós escrevemos o que você disser."
      footer={
        <div>
          <div className="flex justify-between gap-4">
            <Button variant="secondary" onClick={() => (window.location.href = '/comecar/metodo')}>Voltar</Button>
            <Button
              variant="primary"
              disabled={!podeContinuar}
              aria-describedby={podeContinuar ? undefined : 'voz-continuar-dica'}
              onClick={() => (window.location.href = '/comecar/passo/1')}
            >
              Continuar
            </Button>
          </div>
          {!podeContinuar && (
            <p id="voz-continuar-dica" className="mt-3 text-lg text-text-secondary md:text-right">
              Grave sua fala para continuar.
            </p>
          )}
        </div>
      }
    >
      <div className="flex flex-col items-center text-center">
        <button
          type="button"
          onClick={iniciar}
          disabled={ocupado}
          aria-describedby="voz-estado"
          className="group flex flex-col items-center gap-4 rounded-3xl p-2 cursor-pointer disabled:cursor-default focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/30"
        >
          <span className="relative flex items-center justify-center w-28 h-28 md:w-32 md:h-32">
            {estado === 'gravando' && (
              <span aria-hidden="true" data-testid="voz-pulso" className="absolute inset-0 rounded-full bg-primary/30 ring-8 ring-primary/20 motion-safe:animate-ping" />
            )}
            <span
              className={`relative flex items-center justify-center w-full h-full rounded-full text-white shadow-lg transition-all ${
                estado === 'gravando'
                  ? 'bg-primary ring-8 ring-blue-200'
                  : estado === 'processando' || semSessao
                  ? 'bg-slate-400'
                  : 'bg-primary group-hover:bg-primary-dark group-active:scale-95 ring-8 ring-blue-100'
              }`}
            >
              {estado === 'processando'
                ? <span aria-hidden="true" className="w-12 h-12 border-4 border-white/40 border-t-white rounded-full motion-safe:animate-spin" />
                : <IconMic size={52} />}
            </span>
          </span>
          <span className="text-2xl font-bold text-text-primary">{ROTULO[estado]}</span>
        </button>
        <p id="voz-estado" role="status" className="mt-2 text-lg text-text-secondary min-h-[1.75rem]">
          {semSessao ? 'Entre na sua conta para gravar.' : estado === 'gravando' ? 'O microfone está ligado.' : estado === 'processando' ? 'Aguarde um momento.' : transcricao ? 'Se quiser, grave de novo.' : 'O microfone fica ligado por alguns segundos.'}
        </p>
      </div>

      {semSessao && (
        <Alerta tipo={semSessao === 'session_expired' ? 'erro' : 'info'} titulo={VOICE_MESSAGES[semSessao]} className="mt-6">
          <p>
            Depois de entrar, você volta para esta tela.{' '}
            <a href={loginPathFor('/comecar/voz', semSessao === 'session_expired')} className="font-semibold text-primary underline underline-offset-4 hover:text-primary-dark">
              Entrar na minha conta
            </a>
          </p>
          <p className="mt-2">
            Se preferir, <a href="/comecar/passo/1" className="font-semibold text-primary underline underline-offset-4 hover:text-primary-dark">preencha digitando</a>.
          </p>
        </Alerta>
      )}
      {erro && <Alerta tipo="erro" className="mt-6">{erro}</Alerta>}

      {transcricao && (
        <section aria-labelledby="voz-transcricao" className="mt-8 rounded-2xl border-2 border-primary/30 bg-blue-50 p-5">
          <h2 id="voz-transcricao" className="text-xl font-bold text-text-primary">O que entendemos</h2>
          <p className="mt-2 text-xl text-text-primary leading-relaxed">{transcricao}</p>
          {resposta && <p className="mt-4 text-lg text-text-secondary leading-relaxed">{resposta}</p>}
        </section>
      )}

      <h2 className="mt-10 text-xl font-bold text-text-primary">Dicas para gravar</h2>
      <ol className="mt-4 flex flex-col gap-4">
        {DICAS.map((dica, i) => (
          <li key={dica.titulo} className="flex items-start gap-4">
            <span className="flex items-center justify-center w-12 h-12 rounded-xl bg-blue-100 text-primary shrink-0">{dica.icone}</span>
            <span>
              <span className="block text-xl font-semibold text-text-primary"><span className="text-primary">{i + 1}.</span> {dica.titulo}</span>
              <span className="block text-lg text-text-secondary leading-snug">{dica.texto}</span>
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-8 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-lg text-text-secondary leading-snug">
        <IconLock size={24} className="mt-0.5 text-primary" />
        <span>Usamos o áudio só para transformar sua fala em texto.</span>
      </p>
    </OnboardingTemplate>
  )
}
