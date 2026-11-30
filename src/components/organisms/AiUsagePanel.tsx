import { useEffect, useMemo, useState } from 'react'
import { Button } from '../atoms/Button'
import { Spinner } from '../atoms/Spinner'
import { DataTable, StatCard, type Column } from './MetricsCharts'
import { getAiUsage, type AiUsageGroupBy, type AiUsageReport, type AiUsageRow } from '../../services/adminApi'
import { isoDaysAgo } from '../../services/adminMetricsApi'

const PROVIDER: Record<string, string> = { ollama: 'IA da casa (Ollama)', externo: 'Provedor externo' }

export const OPERATION: Record<string, string> = {
  sugestoes: 'Sugestões do currículo',
  diagnostico: 'Diagnóstico do perfil',
  entrevista_avaliacao: 'Entrevista: avaliar a resposta',
  extracao: 'Entrevista: levar para o perfil',
  curriculo_vaga: 'Currículo adaptado à vaga',
  carta: 'Carta de apresentação',
  talker: 'Conversa por voz',
  embedding: 'Compatibilidade com vagas',
  outro: 'Outras'
}

const GROUPS: { value: AiUsageGroupBy; label: string }[] = [
  { value: 'provedor', label: 'Por provedor' },
  { value: 'operacao', label: 'Por tipo de uso' },
  { value: 'dia', label: 'Por dia' }
]
const FIRST_COLUMN: Record<AiUsageGroupBy, string> = { provedor: 'Provedor', operacao: 'Tipo de uso', dia: 'Dia' }
const QUICK = [
  { days: 1, label: 'Hoje' },
  { days: 7, label: 'Últimos 7 dias' },
  { days: 30, label: 'Últimos 30 dias' }
]

const int = (v: number) => v.toLocaleString('pt-BR')
const fmtDate = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '')
export function fmtMs(v: number | null): string {
  if (v === null) return '—'
  return v >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s` : `${int(Math.round(v))} ms`
}
export function fmtCost(v: number | null, moeda = 'US$'): string {
  if (v === null) return '—'
  return `${moeda} ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: v > 0 && v < 0.01 ? 4 : 2 })}`
}
const pct = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

function keyLabel(group: AiUsageGroupBy, key: string) {
  if (group === 'provedor') return PROVIDER[key] ?? key
  if (group === 'operacao') return OPERATION[key] ?? key
  return fmtDate(key)
}

/** Uso da IA por provedor, tipo de uso ou dia (CS-1012): chamadas, erros, p50/p95, tokens e custo estimado do externo. */
export function AiUsagePanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const today = useMemo(() => new Date(), [])
  const [days, setDays] = useState(7)
  const [group, setGroup] = useState<AiUsageGroupBy>('provedor')
  const [data, setData] = useState<AiUsageReport | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    getAiUsage({ de: isoDaysAgo(today, days - 1), ate: isoDaysAgo(today, 0), agrupar: group })
      .then(r => alive && setData(r))
      .catch(e => alive && setError((e as Error).message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [today, days, group, reload, refreshKey])

  const t = data?.totais
  const priced = data?.preco.configurado ?? false
  const columns: Column<AiUsageRow>[] = [
    { key: 'chave', label: FIRST_COLUMN[group], render: r => keyLabel(group, r.chave) },
    { key: 'chamadas', label: 'Chamadas', numeric: true, render: r => int(r.chamadas) },
    { key: 'erros', label: 'Erros', numeric: true, render: r => int(r.erros) },
    { key: 'timeouts', label: 'Sem resposta no tempo', numeric: true, render: r => int(r.timeouts) },
    { key: 'p50', label: 'Tempo típico (p50)', numeric: true, render: r => fmtMs(r.p50_ms) },
    { key: 'p95', label: 'Tempo nos piores casos (p95)', numeric: true, render: r => fmtMs(r.p95_ms) },
    { key: 'tin', label: 'Tokens enviados', numeric: true, render: r => int(r.tokens_entrada) },
    { key: 'tout', label: 'Tokens gerados', numeric: true, render: r => int(r.tokens_saida) },
    ...(priced ? [{ key: 'custo', label: 'Custo estimado (externo)', numeric: true, render: (r: AiUsageRow) => (group === 'provedor' && r.chave === 'ollama' ? 'não cobra' : fmtCost(r.custo_estimado, data?.preco.moeda)) }] : [])
  ]

  return (
    <section aria-labelledby="ia-uso" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 id="ia-uso" className="text-xl font-bold text-slate-900">
        Uso da IA
      </h2>
      <p className="text-base text-slate-600">Quantas vezes cada provedor foi chamado, quantas deram erro, quanto demorou e quantos tokens gastou. Nenhum texto das pessoas é guardado aqui, só os números.</p>

      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div role="group" aria-label="Período do uso" className="flex flex-wrap gap-2">
          {QUICK.map(q => (
            <button
              key={q.days}
              type="button"
              aria-pressed={days === q.days}
              onClick={() => setDays(q.days)}
              className={`min-h-[44px] cursor-pointer rounded-lg border px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-primary/30 ${
                days === q.days ? 'border-primary bg-primary text-white' : 'border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Agrupar o uso" className="flex flex-wrap gap-2 lg:ml-auto">
          {GROUPS.map(g => (
            <button
              key={g.value}
              type="button"
              aria-pressed={group === g.value}
              onClick={() => setGroup(g.value)}
              className={`min-h-[44px] cursor-pointer rounded-lg border px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-primary/30 ${
                group === g.value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4">
          <p className="text-base font-semibold text-red-900">Não foi possível carregar o uso da IA</p>
          <p className="text-base text-red-900">{error}</p>
          <Button size="md" variant="secondary" className="mt-2" onClick={() => setReload(n => n + 1)}>
            Tentar de novo
          </Button>
        </div>
      )}
      {loading && !error && (
        <p className="mt-4 flex items-center gap-3 text-base text-slate-600" role="status">
          <Spinner /> Calculando o uso…
        </p>
      )}

      {data && t && !error && (
        <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
          <p className="mt-3 text-base text-slate-600" aria-live="polite">
            De {fmtDate(data.de)} até {fmtDate(data.ate)}.
          </p>
          {t.chamadas === 0 ? (
            <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-lg text-slate-700">Nenhuma chamada à IA neste período.</p>
          ) : (
            <>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="ia-uso-cartoes">
                <StatCard label="Chamadas" value={int(t.chamadas)} hint={`${int(t.sucessos)} deram certo`} />
                <StatCard label="Erros" value={int(t.erros + t.timeouts)} hint={`${pct(t.taxa_erro)} das chamadas · ${int(t.timeouts)} sem resposta no tempo`} />
                <StatCard label="Tempo de resposta" value={fmtMs(t.p50_ms)} hint={<>típico · nos piores casos {fmtMs(t.p95_ms)}</>} />
                <StatCard
                  label={priced ? 'Custo estimado do externo' : 'Tokens'}
                  value={priced ? fmtCost(t.custo_estimado, data.preco.moeda) : int(t.tokens_entrada + t.tokens_saida)}
                  hint={
                    priced ? (
                      <>
                        {int(t.tokens_entrada + t.tokens_saida)} tokens no total
                      </>
                    ) : (
                      <>
                        {int(t.tokens_entrada)} enviados · {int(t.tokens_saida)} gerados
                      </>
                    )
                  }
                />
              </div>
              {!priced && (
                <p className="mt-3 text-base text-slate-700" data-testid="ia-uso-sem-preco">
                  <strong>Custo do externo: não configurado.</strong> Informe o preço por 1 milhão de tokens em "Custo e alertas", abaixo, para ver uma estimativa. A IA da casa
                  (Ollama) não cobra por token.
                </p>
              )}
              <div className="mt-4">
                <DataTable caption={`Uso da IA ${GROUPS.find(g => g.value === group)?.label.toLowerCase()}`} columns={columns} rows={data.grupos} rowKey={r => r.chave} />
              </div>
              {data.observacao && <p className="mt-2 text-sm text-slate-600">{data.observacao}</p>}
            </>
          )}
        </div>
      )}
    </section>
  )
}
