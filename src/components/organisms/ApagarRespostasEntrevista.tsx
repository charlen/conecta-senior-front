/**
 * "Apagar minhas respostas da entrevista" em /meu-perfil (Titan CS-1064, CS-1063).
 *
 * DELETE /interview/sessions/me apaga o texto de todas as respostas da entrevista por voz
 * (inclusive uma entrevista não terminada) e descarta as sugestões dela ainda não revisadas.
 * O que a pessoa já aceitou continua no perfil. A gravação de voz nunca é guardada.
 * Pede confirmação antes (painel na própria página, com foco no título).
 */
import { useEffect, useRef, useState } from 'react'
import { Button } from '../atoms/Button'
import { Alerta } from '../molecules/Alerta'
import { InterviewError, interviewApi } from '../../services/interviewApi'
import { loginPathFor } from '../../utils/session'

type Estado = 'inicio' | 'confirmar' | 'apagando' | 'apagado'

export function ApagarRespostasEntrevista() {
  const [estado, setEstado] = useState<Estado>('inicio')
  const [erro, setErro] = useState<string | null>(null)
  const confirmarRef = useRef<HTMLHeadingElement>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const sucessoRef = useRef<HTMLDivElement>(null)
  const voltarFoco = useRef(false)

  // Link from the interview consent (/meu-perfil#entrevista-respostas): the profile loads first.
  useEffect(() => {
    if (window.location.hash === '#entrevista-respostas') document.getElementById('entrevista-respostas')?.scrollIntoView()
  }, [])

  useEffect(() => {
    if (estado === 'confirmar') confirmarRef.current?.focus()
    if (estado === 'apagado') sucessoRef.current?.focus()
    if (estado === 'inicio' && voltarFoco.current) {
      voltarFoco.current = false
      botaoRef.current?.focus()
    }
  }, [estado])

  const cancelar = () => {
    voltarFoco.current = true
    setErro(null)
    setEstado('inicio')
  }

  const apagar = async () => {
    setErro(null)
    setEstado('apagando')
    try {
      await interviewApi.deleteMyAnswers()
      setEstado('apagado')
    } catch (e) {
      if (e instanceof InterviewError && (e.kind === 'no_session' || e.kind === 'session_expired')) {
        window.location.replace(loginPathFor('/meu-perfil', e.kind === 'session_expired'))
        return
      }
      setErro(e instanceof InterviewError && e.kind === 'network' ? e.message : 'Não conseguimos apagar agora. Tente de novo em alguns instantes.')
      setEstado('confirmar')
    }
  }

  return (
    <section id="entrevista-respostas" aria-labelledby="entrevista-respostas-titulo" className="space-y-4 border-t-2 border-slate-100 pt-8">
      <h2 id="entrevista-respostas-titulo" className="text-2xl md:text-3xl font-bold text-slate-900">
        Suas respostas da entrevista por voz
      </h2>
      <p className="text-lg md:text-xl text-slate-700 leading-relaxed">
        Se você fez a entrevista por voz, guardamos o texto das suas respostas para você continuar depois e para sugerir melhorias no
        perfil. A gravação da sua voz não é guardada.
      </p>

      {estado === 'inicio' && (
        <Button ref={botaoRef} variant="secondary" onClick={() => setEstado('confirmar')}>
          Apagar minhas respostas da entrevista
        </Button>
      )}

      {(estado === 'confirmar' || estado === 'apagando') && (
        <div className="rounded-2xl border-2 border-red-700 bg-red-50 p-5 md:p-6" role="group" aria-labelledby="apagar-entrevista-titulo">
          <h3 id="apagar-entrevista-titulo" ref={confirmarRef} tabIndex={-1} className="text-xl md:text-2xl font-bold text-slate-900 rounded focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2563eb]/30">
            Apagar suas respostas da entrevista?
          </h3>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-lg md:text-xl leading-relaxed text-slate-800">
            <li>Apagamos o texto de todas as suas respostas, inclusive de uma entrevista que você ainda não terminou.</li>
            <li>As sugestões da entrevista que você ainda não revisou são descartadas.</li>
            <li>O que você já aceitou continua no seu perfil.</li>
            <li>Não dá para desfazer. Você pode fazer uma nova entrevista quando quiser.</li>
          </ul>
          {erro && (
            <div role="alert" className="mt-4">
              <Alerta tipo="erro">{erro}</Alerta>
            </div>
          )}
          <div className="mt-5 flex flex-col gap-3 md:flex-row-reverse md:justify-start">
            <Button variant="danger" disabled={estado === 'apagando'} onClick={() => void apagar()}>
              {estado === 'apagando' ? 'Apagando…' : 'Sim, apagar minhas respostas'}
            </Button>
            <Button variant="secondary" disabled={estado === 'apagando'} onClick={cancelar}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {estado === 'apagado' && (
        <div ref={sucessoRef} tabIndex={-1} role="status" className="rounded focus:outline-none focus-visible:ring-4 focus-visible:ring-[#2563eb]/30">
          <Alerta tipo="sucesso" titulo="Pronto. Suas respostas da entrevista foram apagadas.">
            O que você já tinha aceitado continua no seu perfil.
          </Alerta>
        </div>
      )}
    </section>
  )
}
