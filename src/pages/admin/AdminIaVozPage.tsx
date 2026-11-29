import { useEffect, useState } from 'react'
import { AdminPageTemplate } from '../../components/templates/AdminPageTemplate'
import { Alerta } from '../../components/molecules/Alerta'
import { Button } from '../../components/atoms/Button'
import { Spinner } from '../../components/atoms/Spinner'
import { getAiStatus, type AiStatus } from '../../services/adminApi'
import { VoiceProfilesPanel } from '../../components/organisms/VoiceProfilesPanel'
import { formatDateTime } from '../../utils/adminFormat'

const STATE: Record<string, { label: string; text: string; className: string }> = {
  CLOSED: { label: 'Normal', text: 'Tudo passa pelo modelo principal (Ollama).', className: 'bg-green-100 text-green-900 border-green-300' },
  OPEN: { label: 'Usando o reserva', text: 'O modelo principal falhou; as chamadas vão para o provedor externo enquanto o principal é testado.', className: 'bg-red-100 text-red-900 border-red-300' },
  DUAL: { label: 'Em teste', text: 'O principal voltou e está sendo comparado com o reserva antes de assumir sozinho.', className: 'bg-amber-100 text-amber-900 border-amber-300' }
}

/** /admin/ia: GET /admin/ai/status with the admin JWT (CS-1053) and the interviewer voice (CS-1069). */
export default function AdminIaVozPage() {
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = () => {
    setLoading(true)
    setError('')
    getAiStatus()
      .then(setStatus)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }
  useEffect(load, [])

  const b = status?.breaker
  const state = b ? STATE[b.estado] ?? { label: b.estado, text: '', className: 'bg-slate-100 text-slate-800 border-slate-300' } : null
  const config = Object.entries(status?.config_efetiva ?? {}).sort(([a], [z]) => a.localeCompare(z))

  return (
    <AdminPageTemplate current="/admin/ia">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">IA e voz</h1>
          <p className="mt-2 text-lg text-slate-600">Estado do modelo de IA usado nas sugestões de currículo e na entrevista, e a voz da entrevistadora.</p>
        </div>
        <Button size="md" variant="secondary" disabled={loading} onClick={load}>
          Atualizar
        </Button>
      </div>

      {error && (
        <div role="alert" className="mt-6">
          <Alerta tipo="erro" titulo="Não foi possível ler o estado da IA">
            {error}
          </Alerta>
        </div>
      )}
      {loading && !status && (
        <div className="mt-10 flex items-center gap-3 text-lg text-slate-600">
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
              <p className="text-sm font-bold uppercase tracking-wide text-slate-500">Situação</p>
              <p className="mt-2 flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-3 py-1 text-lg font-bold ${state.className}`}>{state.label}</span>
                <span className="text-base text-slate-600">Provedor atual: <strong className="text-slate-900">{status.provedor_atual || '—'}</strong></span>
              </p>
              {state.text && <p className="mt-3 text-lg text-slate-700">{state.text}</p>}
              {b.aberto_ate && <p className="mt-1 text-base text-slate-600">Volta a testar o principal em {formatDateTime(b.aberto_ate)}.</p>}
              {b.dual_ate && <p className="mt-1 text-base text-slate-600">Teste em dupla até {formatDateTime(b.dual_ate)}.</p>}
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-base">
              <dt className="text-slate-600">Falhas seguidas</dt>
              <dd className="text-right font-bold">{b.falhas_consecutivas}</dd>
              <dt className="text-slate-600">Falhas na janela</dt>
              <dd className="text-right font-bold">
                {b.falhas_na_janela} de {b.tamanho_janela}
              </dd>
              <dt className="text-slate-600">Sonda</dt>
              <dd className="text-right font-bold">{b.sonda_saudavel ? 'saudável' : 'sem resposta'}</dd>
              <dt className="text-slate-600">Divergências</dt>
              <dd className="text-right font-bold">{b.divergencias_dual}</dd>
            </dl>
          </section>

          <section aria-labelledby="ia-falhas" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 id="ia-falhas" className="text-xl font-bold text-slate-900">Últimas falhas</h2>
            {b.ultimas_falhas.length === 0 ? (
              <p className="mt-2 text-base text-slate-600">Nenhuma falha registrada nesta instância.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {b.ultimas_falhas.map((f, i) => (
                  <li key={i} className="py-2 text-base">
                    <span className="font-semibold">{formatDateTime(f.em)}</span> · {f.provedor}
                    <span className="block break-words font-mono text-sm text-slate-700">{f.erro}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="ia-config" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 id="ia-config" className="text-xl font-bold text-slate-900">Configuração em uso</h2>
            <p className="text-sm text-slate-600">Chaves secretas aparecem mascaradas.</p>
            <dl className="mt-3 grid gap-x-6 gap-y-1 md:grid-cols-[auto_1fr]">
              {config.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="break-all font-mono text-sm text-slate-600">{k}</dt>
                  <dd className="break-all font-mono text-sm text-slate-900 pb-1 md:pb-0">{v === '' || v == null ? '—' : String(v)}</dd>
                </div>
              ))}
            </dl>
            {status.observacao && <p className="mt-4 text-sm text-slate-600">{status.observacao}</p>}
          </section>
        </>
      )}

      <VoiceProfilesPanel />
    </AdminPageTemplate>
  )
}
