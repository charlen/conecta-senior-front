import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { AdminPageTemplate } from '../../components/templates/AdminPageTemplate'
import { Alerta } from '../../components/molecules/Alerta'
import { Button } from '../../components/atoms/Button'
import { Spinner } from '../../components/atoms/Spinner'
import { ChartWithTable, DataTable, HorizontalBars, SERIES_COLORS, StatCard, type Series } from '../../components/organisms/MetricsCharts'
import { ImpactSection } from '../../components/organisms/ImpactSection'
import {
  formatNumber,
  formatSeconds,
  getInterviewMetrics,
  getProfileStrength,
  getSuggestionMetrics,
  isoDaysAgo,
  type InterviewMetrics,
  type Period,
  type ProfileStrength,
  type QuestionFunnel,
  type SectionStrength,
  type SuggestionMetrics,
  type SuggestionRate
} from '../../services/adminMetricsApi'
import { SUGGESTION_GROUPS, sectionLabel } from '../../utils/aiResumeLabels'

const QUICK = [7, 30, 90]
const ORIGENS = [
  { value: '', label: 'Todas' },
  { value: 'assistente', label: 'Assistente do perfil' },
  { value: 'entrevista', label: 'Entrevista por voz' }
]
const tipoLabel = (tipo: string) => SUGGESTION_GROUPS.find(g => g.tipo === tipo)?.titulo ?? tipo
const origemLabel = (o: string) => ORIGENS.find(x => x.value === o)?.label ?? o
const fmtDate = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '')
const pct = (v: number) => `${formatNumber(v)}%`

type State<T> = { data: T | null; error: string; loading: boolean }
const initial = { data: null, error: '', loading: true }

/** /admin/metricas (CS-1057, CS-1058, CS-985): força do perfil, funil da entrevista e sugestões. */
export default function AdminMetricasPage() {
  const today = useMemo(() => new Date(), [])
  const [period, setPeriod] = useState<Period>({ de: isoDaysAgo(today, 29), ate: isoDaysAgo(today, 0) })
  const [draft, setDraft] = useState<Period>(period)
  const [strength, setStrength] = useState<State<ProfileStrength>>(initial)
  const [funnel, setFunnel] = useState<State<InterviewMetrics>>(initial)
  const [sugs, setSugs] = useState<State<SuggestionMetrics>>(initial)

  /** Bumped by "Tentar de novo" in a section that failed. */
  const [loadKey, setLoadKey] = useState(0)
  const retry = () => setLoadKey(k => k + 1)

  useEffect(() => {
    const run = <T,>(fn: (p: Period) => Promise<T>, set: (s: State<T>) => void) => {
      set({ data: null, error: '', loading: true })
      fn(period)
        .then(data => set({ data, error: '', loading: false }))
        .catch(e => set({ data: null, error: e.message, loading: false }))
    }
    run(getProfileStrength, setStrength)
    run(getInterviewMetrics, setFunnel)
    run(getSuggestionMetrics, setSugs)
  }, [period, loadKey])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setPeriod({ ...draft })
  }
  const quick = (days: number) => {
    const p = { de: isoDaysAgo(today, days - 1), ate: isoDaysAgo(today, 0) }
    setDraft(p)
    setPeriod(p)
  }

  return (
    <AdminPageTemplate current="/admin/metricas">
      <h1 className="text-3xl font-bold text-slate-900">Métricas</h1>
      <p className="mt-2 text-lg text-slate-600">
        Números do produto, sempre somados: nenhuma pessoa aparece aqui. Mostram se a entrevista deixa o currículo mais forte, onde as pessoas param e o que fazem com as sugestões da IA.
      </p>

      <form onSubmit={submit} aria-label="Período" className="mt-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-end">
        <div className="flex flex-wrap gap-4">
          <label className="flex flex-col gap-1 text-base font-semibold text-slate-800">
            De
            <input
              type="date"
              required
              value={draft.de}
              max={draft.ate}
              onChange={e => setDraft(d => ({ ...d, de: e.target.value }))}
              className="min-h-[48px] rounded-lg border border-slate-400 px-3 text-lg focus:outline-none focus:ring-4 focus:ring-primary/30"
            />
          </label>
          <label className="flex flex-col gap-1 text-base font-semibold text-slate-800">
            Até
            <input
              type="date"
              required
              value={draft.ate}
              min={draft.de}
              onChange={e => setDraft(d => ({ ...d, ate: e.target.value }))}
              className="min-h-[48px] rounded-lg border border-slate-400 px-3 text-lg focus:outline-none focus:ring-4 focus:ring-primary/30"
            />
          </label>
          <div className="flex items-end">
            <Button size="md" type="submit">
              Ver números
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <span className="text-base text-slate-600">Atalhos:</span>
          {QUICK.map(d => (
            <button
              key={d}
              type="button"
              onClick={() => quick(d)}
              className="min-h-[44px] rounded-lg border border-slate-300 px-3 text-base font-semibold text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer"
            >
              Últimos {d} dias
            </button>
          ))}
        </div>
      </form>
      <p className="mt-2 text-base text-slate-600" aria-live="polite">
        Mostrando de {fmtDate(period.de)} até {fmtDate(period.ate)}.
      </p>

      <StrengthSection state={strength} onRetry={retry} />
      <FunnelSection state={funnel} onRetry={retry} />
      <SuggestionsSection state={sugs} onRetry={retry} />
      <ImpactSection period={period} />
    </AdminPageTemplate>
  )
}

function Section({ id, title, text, children }: { id: string; title: string; text: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10 border-t border-slate-200 pt-8">
      <h2 id={id} className="text-2xl font-bold text-slate-900">
        {title}
      </h2>
      <p className="mt-1 text-lg text-slate-600">{text}</p>
      {children}
    </section>
  )
}

function Status<T>({ state, onRetry, what, empty, children }: { state: State<T>; onRetry: () => void; what: string; empty: (d: T) => boolean; children: (d: T) => ReactNode }) {
  if (state.loading)
    return (
      <div className="mt-4 flex items-center gap-3 text-lg text-slate-600" role="status">
        <Spinner /> Carregando {what}…
      </div>
    )
  if (state.error)
    return (
      <div role="alert" className="mt-4">
        <Alerta tipo="erro" titulo={`Não foi possível carregar ${what}`}>
          {state.error}
        </Alerta>
        <Button size="md" variant="primary" className="mt-4" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    )
  if (!state.data || empty(state.data))
    return <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-lg text-slate-700">Ainda não há dados neste período. Tente um período maior.</p>
  return <>{children(state.data)}</>
}

function StrengthSection({ state, onRetry }: { state: State<ProfileStrength>; onRetry: () => void }) {
  const series: Series[] = [
    { key: 'antes', label: 'Antes da entrevista', color: SERIES_COLORS.neutral },
    { key: 'depois', label: 'Depois da entrevista', color: SERIES_COLORS.s1 }
  ]
  return (
    <Section id="m-forca" title="A entrevista deixa o perfil mais forte?" text="Força do perfil (de 0 a 100, a mesma nota do diagnóstico) de quem terminou a entrevista: no começo e depois de revisar as sugestões.">
      <Status state={state} onRetry={onRetry} what="a força do perfil" empty={d => d.com_medicao === 0}>
        {d => (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
              <StatCard label="Nota média antes" value={formatNumber(d.media_antes)} />
              <StatCard label="Nota média depois" value={formatNumber(d.media_depois)} />
              <StatCard
                label="Ganho médio"
                value={`${d.ganho_medio > 0 ? '+' : ''}${formatNumber(d.ganho_medio)}`}
                hint={d.ganho_medio > 0 ? 'pontos a mais, em média' : d.ganho_medio < 0 ? 'pontos a menos, em média' : 'sem mudança, em média'}
              />
              <StatCard label="Perfis que melhoraram" value={`${d.melhoraram} de ${d.com_medicao}`} hint={`${d.iguais} ficaram iguais · ${d.pioraram} caíram`} />
            </div>
            {d.concluidas > d.com_medicao && (
              <p className="mt-3 text-base text-slate-600">
                {d.concluidas - d.com_medicao} entrevista(s) terminada(s) antes desta medição começar ficaram de fora.
              </p>
            )}
            <h3 className="mt-6 text-xl font-bold text-slate-900">Por parte do perfil</h3>
            <ChartWithTable
              label="força do perfil por parte"
              chart={<HorizontalBars series={series} max={100} rows={d.secoes.map(s => ({ label: sectionLabel(s.secao), values: { antes: s.antes, depois: s.depois } }))} />}
              table={
                <DataTable<SectionStrength>
                  caption="Nota média de cada parte do perfil antes e depois da entrevista (0 a 100)"
                  rows={d.secoes}
                  rowKey={s => s.secao}
                  columns={[
                    { key: 'secao', label: 'Parte do perfil', render: s => sectionLabel(s.secao) },
                    { key: 'antes', label: 'Antes', numeric: true, render: s => formatNumber(s.antes) },
                    { key: 'depois', label: 'Depois', numeric: true, render: s => formatNumber(s.depois) },
                    { key: 'dif', label: 'Diferença', numeric: true, render: s => `${s.depois - s.antes > 0 ? '+' : ''}${formatNumber(s.depois - s.antes)}` }
                  ]}
                />
              }
            />
          </>
        )}
      </Status>
    </Section>
  )
}

function FunnelSection({ state, onRetry }: { state: State<InterviewMetrics>; onRetry: () => void }) {
  const [sel, setSel] = useState('')
  return (
    <Section id="m-funil" title="Onde as pessoas param na entrevista" text="Para cada pergunta do roteiro: quantas pessoas chegaram, responderam ou pularam, quantas vezes a entrevistadora pediu mais detalhes e quanto tempo levou.">
      <Status state={state} onRetry={onRetry} what="o funil da entrevista" empty={d => d.iniciadas === 0}>
        {d => {
          const key = (v: { script_id: number; versao: number }) => `${v.script_id}-${v.versao}`
          const v = d.versoes.find(x => key(x) === sel) ?? d.versoes[d.versoes.length - 1]
          return (
            <>
              <div className="mt-4 grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
                <StatCard label="Começaram" value={d.iniciadas} />
                <StatCard label="Terminaram" value={d.concluidas} hint={`${pct(d.iniciadas ? (100 * d.concluidas) / d.iniciadas : 0)} de quem começou`} />
                <StatCard label="Desistiram" value={d.abandonadas} hint="pararam e não voltaram em 24 horas" />
                <StatCard label="Em andamento" value={d.em_andamento} hint="ainda podem voltar" />
              </div>
              {v && (
                <>
                  <div className="mt-6 flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
                    <h3 className="text-xl font-bold text-slate-900">
                      {v.nome || 'Roteiro'} · versão {v.versao}
                    </h3>
                    {d.versoes.length > 1 && (
                      <label className="flex min-w-0 flex-col gap-1 text-base font-semibold text-slate-800">
                        Versão do roteiro
                        <select
                          value={key(v)}
                          onChange={e => setSel(e.target.value)}
                          className="min-h-[48px] max-w-full rounded-lg border border-slate-400 bg-white px-3 text-lg focus:outline-none focus:ring-4 focus:ring-primary/30"
                        >
                          {d.versoes.map(x => (
                            <option key={key(x)} value={key(x)}>
                              {(x.nome || 'Roteiro') + ` · versão ${x.versao} (${x.iniciadas} entrevista${x.iniciadas === 1 ? '' : 's'})`}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  <p className="mt-1 text-base text-slate-600">
                    {v.iniciadas} começaram · {v.concluidas} terminaram ({pct(v.taxa_conclusao)}) · {v.abandonadas} desistiram
                  </p>
                  <ChartWithTable
                    label="pessoas que chegaram a cada pergunta"
                    chart={
                      <HorizontalBars
                        series={[{ key: 'chegaram', label: 'Chegaram à pergunta', color: SERIES_COLORS.s1 }]}
                        max={Math.max(1, v.iniciadas)}
                        rows={v.perguntas.map(q => ({
                          label: `${q.ordem}. ${q.pergunta}`,
                          values: { chegaram: q.chegaram },
                          note: q.abandonos > 0 ? `${q.abandonos} ${q.abandonos === 1 ? 'pessoa desistiu' : 'pessoas desistiram'} aqui (${pct(q.taxa_abandono)})` : undefined
                        }))}
                      />
                    }
                    table={<FunnelTable perguntas={v.perguntas} />}
                  />
                </>
              )}
            </>
          )
        }}
      </Status>
    </Section>
  )
}

function FunnelTable({ perguntas }: { perguntas: QuestionFunnel[] }) {
  return (
    <DataTable<QuestionFunnel>
      caption="Funil da entrevista por pergunta"
      rows={perguntas}
      rowKey={q => q.question_id}
      columns={[
        { key: 'p', label: 'Pergunta', render: q => `${q.ordem}. ${q.pergunta}${q.obrigatoria ? ' (obrigatória)' : ''}` },
        { key: 'c', label: 'Chegaram', numeric: true, render: q => q.chegaram },
        { key: 'r', label: 'Responderam', numeric: true, render: q => q.responderam },
        { key: 's', label: 'Pularam', numeric: true, render: q => q.pularam },
        { key: 'n', label: 'Não se aplicava', numeric: true, render: q => q.nao_se_aplica },
        { key: 'a', label: 'Pedidos de mais detalhes', numeric: true, render: q => `${q.aprofundamentos} (${formatNumber(q.media_aprofundamentos)} por pessoa)` },
        { key: 'd', label: 'Desistiram aqui', numeric: true, render: q => `${q.abandonos} (${pct(q.taxa_abandono)})` },
        { key: 't', label: 'Tempo médio', numeric: true, render: q => formatSeconds(q.tempo_medio_seg) }
      ]}
    />
  )
}

function SuggestionsSection({ state, onRetry }: { state: State<SuggestionMetrics>; onRetry: () => void }) {
  const [origem, setOrigem] = useState('')
  const series: Series[] = [
    { key: 'aceitas', label: 'Aceitas', color: SERIES_COLORS.s1 },
    { key: 'editadas', label: 'Editadas', color: SERIES_COLORS.s2 },
    { key: 'recusadas', label: 'Recusadas', color: SERIES_COLORS.s3 }
  ]
  return (
    <Section id="m-sugestoes" title="O que as pessoas fazem com as sugestões da IA" text="Quantas sugestões foram aceitas como vieram, editadas antes de usar ou recusadas, por tipo. Ajuda a melhorar os textos que a IA propõe.">
      <Status state={state} onRetry={onRetry} what="as sugestões" empty={d => d.geral.total === 0}>
        {d => {
          const geral = origem ? d.por_origem.find(o => o.origem === origem) : d.geral
          const rows = origem ? d.por_tipo_e_origem.filter(r => r.origem === origem) : d.por_tipo
          return (
            <>
              <fieldset className="mt-4">
                <legend className="text-base font-semibold text-slate-800">De onde veio a sugestão</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ORIGENS.map(o => (
                    <label
                      key={o.value}
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 text-base font-semibold focus-within:ring-4 focus-within:ring-primary/30 ${
                        origem === o.value ? 'border-primary bg-primary/10 text-primary-dark' : 'border-slate-300 bg-white text-slate-800'
                      }`}
                    >
                      <input type="radio" name="origem" value={o.value} checked={origem === o.value} onChange={() => setOrigem(o.value)} className="h-5 w-5" />
                      {o.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              {!geral || geral.total === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-lg text-slate-700">Nenhuma sugestão desta origem no período.</p>
              ) : (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
                    <StatCard label="Aceitas" value={pct(geral.taxa_aceitacao)} hint={`${geral.aceitas} sugestões`} />
                    <StatCard label="Editadas" value={pct(geral.taxa_edicao)} hint={`${geral.editadas} sugestões`} />
                    <StatCard label="Recusadas" value={pct(geral.taxa_recusa)} hint={`${geral.recusadas} sugestões`} />
                    <StatCard label="Ainda sem resposta" value={geral.pendentes} hint={`de ${geral.total} sugestões`} />
                  </div>
                  <p className="mt-2 text-base text-slate-600">As porcentagens contam só as sugestões que a pessoa já respondeu.</p>
                  <h3 className="mt-6 text-xl font-bold text-slate-900">Por tipo de sugestão{origem ? ` · ${origemLabel(origem)}` : ''}</h3>
                  <ChartWithTable
                    label="sugestões por tipo"
                    chart={
                      <HorizontalBars
                        stacked
                        series={series}
                        rows={rows.map(r => ({
                          label: tipoLabel(r.tipo),
                          values: { aceitas: r.aceitas, editadas: r.editadas, recusadas: r.recusadas },
                          note: `${pct(r.taxa_aceitacao)} aceitas · ${pct(r.taxa_edicao)} editadas · ${pct(r.taxa_recusa)} recusadas${r.pendentes ? ` · ${r.pendentes} sem resposta` : ''}`
                        }))}
                      />
                    }
                    table={
                      <DataTable<SuggestionRate>
                        caption={`Sugestões por tipo${origem ? `, origem ${origemLabel(origem)}` : ''}`}
                        rows={rows}
                        rowKey={r => r.tipo + r.origem}
                        columns={[
                          { key: 't', label: 'Tipo', render: r => tipoLabel(r.tipo) },
                          { key: 'a', label: 'Aceitas', numeric: true, render: r => `${r.aceitas} (${pct(r.taxa_aceitacao)})` },
                          { key: 'e', label: 'Editadas', numeric: true, render: r => `${r.editadas} (${pct(r.taxa_edicao)})` },
                          { key: 'r', label: 'Recusadas', numeric: true, render: r => `${r.recusadas} (${pct(r.taxa_recusa)})` },
                          { key: 'p', label: 'Sem resposta', numeric: true, render: r => r.pendentes },
                          { key: 'b', label: 'Bloqueadas', numeric: true, render: r => r.bloqueadas },
                          { key: 'n', label: 'Total', numeric: true, render: r => r.total }
                        ]}
                      />
                    }
                  />
                </>
              )}
            </>
          )
        }}
      </Status>
    </Section>
  )
}
