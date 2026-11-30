import { useCallback, useEffect, useRef, useState } from 'react'
import { AdminPageTemplate } from '../../components/templates/AdminPageTemplate'
import { Alerta } from '../../components/molecules/Alerta'
import { ConfirmModal } from '../../components/molecules/ConfirmModal'
import { Button } from '../../components/atoms/Button'
import { Spinner } from '../../components/atoms/Spinner'
import { getAiStatus, runAiAction, type AiAction, type AiStatus } from '../../services/adminApi'
import { VoiceProfilesPanel } from '../../components/organisms/VoiceProfilesPanel'
import { AiConfigPanel } from '../../components/organisms/AiConfigPanel'
import { AiUsagePanel } from '../../components/organisms/AiUsagePanel'
import { AiBreakerTimeline } from '../../components/organisms/AiBreakerTimeline'
import { formatDateTime } from '../../utils/adminFormat'

/** Status refresh interval (CS-1007). */
export const AI_STATUS_POLL_MS = 10_000

type StateInfo = { label: string; text: string; className: string }

const STATE: Record<string, StateInfo> = {
  CLOSED: {
    label: 'Normal',
    text: 'A IA da casa (Ollama) está respondendo tudo. Nada a fazer.',
    className: 'bg-green-100 text-green-900 border-green-300'
  },
  OPEN: {
    label: 'Usando o reserva',
    text: 'A IA da casa falhou várias vezes seguidas. Para ninguém ficar sem resposta, as chamadas estão indo para o provedor externo. De tempos em tempos testamos a IA da casa e voltamos sozinhos quando ela melhorar.',
    className: 'bg-red-100 text-red-900 border-red-300'
  },
  DUAL: {
    label: 'Voltando ao normal',
    text: 'A IA da casa voltou a responder. Por alguns minutos mandamos cada pedido para as duas e usamos a resposta da casa. Se tudo correr bem, voltamos ao normal.',
    className: 'bg-amber-100 text-amber-900 border-amber-300'
  }
}

const FORCED: Record<string, StateInfo> = {
  ollama: {
    label: 'Fixado na IA da casa',
    text: 'Um administrador fixou a IA da casa (Ollama). Mesmo se ela falhar, o sistema não troca sozinho para o reserva. Use "Voltar ao automático" para desfazer.',
    className: 'bg-blue-100 text-blue-900 border-blue-300'
  },
  externo: {
    label: 'Fixado no reserva',
    text: 'Um administrador mandou tudo para o provedor externo. A IA da casa não é usada até alguém clicar em "Voltar ao automático".',
    className: 'bg-purple-100 text-purple-900 border-purple-300'
  }
}

const PROVIDER: Record<string, string> = {
  ollama: 'IA da casa (Ollama)',
  externo: 'Provedor externo',
  'ollama+externo': 'Os dois (em teste)',
  nenhum: 'Nenhum: a IA está fora do ar'
}

const ACTION_TEXT: Record<AiAction, { title: string; message: string; confirm: string; done: string }> = {
  forcar_ollama: {
    title: 'Fixar na IA da casa?',
    message: 'Todas as chamadas vão para o Ollama, mesmo se ele falhar. Use quando o Ollama já foi consertado e você não quer esperar o teste automático. A ação fica registrada com o seu nome.',
    confirm: 'Fixar no Ollama',
    done: 'Pronto: a IA da casa ficou fixada.'
  },
  forcar_externo: {
    title: 'Mandar tudo para o reserva?',
    message: 'Todas as chamadas vão para o provedor externo, que pode cobrar por uso. Use durante uma manutenção do Ollama. A ação fica registrada com o seu nome.',
    confirm: 'Usar o externo',
    done: 'Pronto: tudo vai para o provedor externo.'
  },
  resetar: {
    title: 'Voltar ao automático?',
    message: 'O sistema volta a escolher sozinho, começando pela IA da casa, e os contadores de falha são zerados. A ação fica registrada com o seu nome.',
    confirm: 'Voltar ao automático',
    done: 'Pronto: o sistema voltou ao automático.'
  }
}

const ACTION_LABEL: Record<string, string> = {
  forcar_ollama: 'fixou a IA da casa',
  forcar_externo: 'mandou tudo para o externo',
  resetar: 'voltou ao automático'
}

function ms(v: number) {
  return v >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s` : `${v} ms`
}

/** /admin/ia: AI status that refreshes itself, manual actions, editable config (CS-1007/1008/1009) and the interviewer voice (CS-1069). */
export default function AdminIaVozPage() {
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [readAt, setReadAt] = useState('')
  const [confirm, setConfirm] = useState<AiAction | null>(null)
  const [acting, setActing] = useState(false)
  const [notice, setNotice] = useState<{ tipo: 'sucesso' | 'erro'; text: string } | null>(null)
  const [historyKey, setHistoryKey] = useState(0)
  /** Muda quando preço ou alerta mudam em "Custo e alertas", para o uso e a linha do tempo relerem. */
  const [obsKey, setObsKey] = useState(0)
  const busy = useRef(false)

  const load = useCallback((quiet = false) => {
    if (busy.current) return
    busy.current = true
    if (!quiet) setLoading(true)
    getAiStatus()
      .then(s => {
        setStatus(s)
        setError('')
        setReadAt(s.gerado_em || new Date().toISOString())
      })
      .catch(e => setError(e.message))
      .finally(() => {
        busy.current = false
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    load()
    const id = window.setInterval(() => {
      if (!document.hidden) load(true)
    }, AI_STATUS_POLL_MS)
    return () => window.clearInterval(id)
  }, [load])

  const act = async (action: AiAction) => {
    setConfirm(null)
    setActing(true)
    setNotice(null)
    try {
      const s = await runAiAction(action)
      setStatus(s)
      setReadAt(s.gerado_em || new Date().toISOString())
      setNotice({ tipo: 'sucesso', text: ACTION_TEXT[action].done })
      setHistoryKey(k => k + 1)
    } catch (e) {
      setNotice({ tipo: 'erro', text: (e as Error).message })
    } finally {
      setActing(false)
    }
  }

  const b = status?.breaker
  const state: StateInfo | null = b
    ? FORCED[b.forcado] ?? STATE[b.estado] ?? { label: b.estado, text: '', className: 'bg-slate-100 text-slate-800 border-slate-300' }
    : null
  const noProvider = status?.provedor_atual === 'nenhum'
  const latency = Object.entries(b?.latencia ?? {}).sort(([a], [z]) => a.localeCompare(z))

  return (
    <AdminPageTemplate current="/admin/ia">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">IA e voz</h1>
          <p className="mt-2 text-lg text-slate-600">Estado do modelo de IA usado nas sugestões de currículo e na entrevista, as configurações e a voz da entrevistadora.</p>
        </div>
        <Button size="md" variant="secondary" disabled={loading} onClick={() => load()}>
          Atualizar agora
        </Button>
      </div>

      {error && (
        <div role="alert" className="mt-6">
          <Alerta tipo="erro" titulo="Não foi possível ler o estado da IA">
            {error}
            {status && <span className="block text-base">Mostrando a última leitura. Tentamos de novo em 10 segundos.</span>}
          </Alerta>
          {!status && (
            <Button size="md" variant="primary" className="mt-4" disabled={loading} onClick={() => load()}>
              Tentar de novo
            </Button>
          )}
        </div>
      )}
      {loading && !status && (
        <div className="mt-10 flex items-center gap-3 text-lg text-slate-600" role="status">
          <Spinner /> Carregando…
        </div>
      )}

      {status && b && state && (
        <>
          <section aria-labelledby="ia-agora" className="mt-6 grid gap-4 md:grid-cols-3">
            <h2 id="ia-agora" className="sr-only">
              Situação agora
            </h2>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold uppercase tracking-wide text-slate-500">Situação</p>
                <p className="text-sm text-slate-600">
                  Atualiza sozinha a cada 10 segundos{readAt && <> · lida em {formatDateTime(readAt)}</>}
                </p>
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-2" aria-live="polite">
                <span data-testid="ia-estado" className={`rounded-full border px-3 py-1 text-lg font-bold ${state.className}`}>
                  {state.label}
                </span>
                <span className="text-base text-slate-700">
                  Quem responde agora: <strong className="text-slate-900">{PROVIDER[status.provedor_atual] ?? (status.provedor_atual || '—')}</strong>
                </span>
              </p>
              {state.text && <p className="mt-3 text-lg text-slate-700">{state.text}</p>}
              {noProvider && (
                <p className="mt-2 text-lg font-semibold text-red-800">Sem provedor externo configurado, as telas de IA mostram um aviso de indisponível até o Ollama voltar.</p>
              )}
              {!b.forcado && b.aberto_ate && <p className="mt-1 text-base text-slate-600">Volta a testar a IA da casa a partir de {formatDateTime(b.aberto_ate)}.</p>}
              {!b.forcado && b.dual_ate && <p className="mt-1 text-base text-slate-600">Teste com as duas até {formatDateTime(b.dual_ate)}.</p>}
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-base">
              <dt className="text-slate-600">Falhas seguidas</dt>
              <dd className="text-right font-bold">{b.falhas_consecutivas}</dd>
              <dt className="text-slate-600">Falhas recentes</dt>
              <dd className="text-right font-bold">
                {b.falhas_na_janela} de {b.tamanho_janela}
              </dd>
              <dt className="text-slate-600">Teste da IA da casa</dt>
              <dd className="text-right font-bold">{b.ultima_sonda_em ? (b.sonda_saudavel ? 'respondeu' : 'sem resposta') : 'não testada'}</dd>
              <dt className="text-slate-600">Respostas diferentes</dt>
              <dd className="text-right font-bold">{b.divergencias_dual}</dd>
            </dl>
          </section>

          <section aria-labelledby="ia-latencia" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 id="ia-latencia" className="text-xl font-bold text-slate-900">Tempo de resposta</h2>
            <p className="text-base text-slate-600">Quanto cada provedor levou nas últimas respostas que deram certo.</p>
            {latency.length === 0 ? (
              <p className="mt-2 text-base text-slate-600">Ainda não houve respostas desde que a API ligou.</p>
            ) : (
              <ul className="mt-3 grid gap-3 md:grid-cols-2">
                {latency.map(([name, l]) => (
                  <li key={name} className="rounded-xl border border-slate-200 p-4" aria-label={`Tempo de resposta: ${PROVIDER[name] ?? name}`}>
                    <p className="text-base font-bold text-slate-900">{PROVIDER[name] ?? name}</p>
                    <p className="mt-1 text-lg text-slate-800">
                      Média <strong>{ms(l.media_ms)}</strong> · última <strong>{ms(l.ultima_ms)}</strong>
                    </p>
                    <p className="text-sm text-slate-600">
                      {l.amostras} {l.amostras === 1 ? 'resposta' : 'respostas'}
                      {l.ultimo_sucesso_em && <> · última em {formatDateTime(l.ultimo_sucesso_em)}</>}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="ia-acoes" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 id="ia-acoes" className="text-xl font-bold text-slate-900">Ações manuais</h2>
            <p className="text-base text-slate-600">Para manutenção ou emergência. Cada ação pede confirmação e fica registrada no histórico com o seu nome.</p>
            {notice && (
              <div role={notice.tipo === 'erro' ? 'alert' : 'status'} className="mt-3">
                <Alerta tipo={notice.tipo}>{notice.text}</Alerta>
              </div>
            )}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button size="md" variant="secondary" disabled={acting || b.forcado === 'ollama'} onClick={() => setConfirm('forcar_ollama')}>
                Fixar na IA da casa
              </Button>
              <Button
                size="md"
                variant="secondary"
                disabled={acting || b.forcado === 'externo' || !status.externo_configurado}
                aria-describedby={!status.externo_configurado ? 'ia-sem-externo' : undefined}
                onClick={() => setConfirm('forcar_externo')}
              >
                Mandar tudo para o externo
              </Button>
              <Button size="md" variant="primary" disabled={acting} onClick={() => setConfirm('resetar')}>
                Voltar ao automático
              </Button>
            </div>
            {!status.externo_configurado && (
              <p id="ia-sem-externo" className="mt-2 text-base text-slate-600">
                Para mandar tudo para o externo, configure antes o endereço e o modelo do provedor externo.
              </p>
            )}
            {b.ultima_acao_manual && (
              <p className="mt-3 text-base text-slate-700">
                Última ação: <strong>{b.ultima_acao_manual.por || 'alguém'}</strong> {ACTION_LABEL[b.ultima_acao_manual.acao] ?? b.ultima_acao_manual.acao} em{' '}
                {formatDateTime(b.ultima_acao_manual.em)}.
              </p>
            )}
          </section>

          <section aria-labelledby="ia-falhas" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 id="ia-falhas" className="text-xl font-bold text-slate-900">Últimas falhas</h2>
            {b.ultimas_falhas.length === 0 ? (
              <p className="mt-2 text-base text-slate-600">Nenhuma falha registrada.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {[...b.ultimas_falhas].reverse().map((f, i) => (
                  <li key={i} className="py-2 text-base">
                    <span className="font-semibold">{formatDateTime(f.em)}</span> · {PROVIDER[f.provedor] ?? f.provedor}
                    <span className="block break-words font-mono text-sm text-slate-700">{f.erro}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {/* Uso por provedor (CS-1012) e linha do tempo do breaker (CS-1013): leem o banco, valem para todas as instâncias */}
      <AiBreakerTimeline refreshKey={`${b?.estado ?? ''}-${b?.forcado ?? ''}-${historyKey}-${obsKey}`} />
      <AiUsagePanel refreshKey={obsKey} />

      <AiConfigPanel historyKey={historyKey} onChanged={it => it.grupo === 'custo_alertas' && setObsKey(k => k + 1)} />

      <p className="mt-4 text-sm text-slate-600" data-testid="ia-instancia">
        Situação, falhas, tempos e ações manuais ficam na memória da API. Com mais de uma instância da API, cada uma teria o seu próprio estado e a ação valeria só para a
        que atendeu. As configurações, o uso da IA e a linha do tempo ficam no banco e valem para todas.
      </p>

      <VoiceProfilesPanel />

      <ConfirmModal
        open={confirm !== null}
        title={confirm ? ACTION_TEXT[confirm].title : ''}
        message={confirm ? ACTION_TEXT[confirm].message : ''}
        confirmLabel={confirm ? ACTION_TEXT[confirm].confirm : 'Confirmar'}
        tone={confirm === 'forcar_externo' ? 'danger' : 'default'}
        onConfirm={() => confirm && void act(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </AdminPageTemplate>
  )
}
