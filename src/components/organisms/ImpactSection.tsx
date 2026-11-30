import { useEffect, useState } from 'react'
import { Alerta } from '../molecules/Alerta'
import { Spinner } from '../atoms/Spinner'
import { ChartWithTable, DataTable, HorizontalBars, SERIES_COLORS, StatCard, type Series } from './MetricsCharts'
import { formatNumber, getImpactMetrics, type ImpactComparison, type ImpactGroup, type ImpactMetrics, type MatchingImpact, type Period } from '../../services/adminMetricsApi'

const fmtDate = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '')
const pct = (v: number) => `${formatNumber(v)}%`
const signed = (v: number) => `${v > 0 ? '+' : ''}${formatNumber(v)}`
const pessoas = (n: number) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`

type State = { data: ImpactMetrics | null; error: string; loading: boolean }

/**
 * Seção "Impacto" da página /admin/metricas (CS-984, CS-986, CS-1059): compatibilidade com as
 * vagas antes e depois da primeira melhoria e comparação entre quem usou as melhorias (ou
 * terminou a entrevista) e quem não. Busca os próprios dados a partir do período da página.
 */
export function ImpactSection({ period }: { period: Period }) {
  const [state, setState] = useState<State>({ data: null, error: '', loading: true })
  useEffect(() => {
    let alive = true
    setState({ data: null, error: '', loading: true })
    getImpactMetrics(period)
      .then(data => alive && setState({ data, error: '', loading: false }))
      .catch(e => alive && setState({ data: null, error: e.message, loading: false }))
    return () => {
      alive = false
    }
  }, [period])

  const d = state.data
  const empty = d && d.matching.com_foto === 0 && d.comparacoes.every(c => c.grupos.every(g => g.n === 0))
  return (
    <section aria-labelledby="m-impacto" className="mt-10 border-t border-slate-200 pt-8">
      <h2 id="m-impacto" className="text-2xl font-bold text-slate-900">
        Impacto: quem melhora o perfil recebe mais retorno?
      </h2>
      <p className="mt-1 text-lg text-slate-600">
        Compara a compatibilidade com as vagas antes e depois das melhorias, e o retorno das empresas de quem usou as melhorias ou terminou a entrevista com o de quem não usou.
      </p>
      {state.loading ? (
        <div className="mt-4 flex items-center gap-3 text-lg text-slate-600" role="status">
          <Spinner /> Carregando o impacto…
        </div>
      ) : state.error ? (
        <div role="alert" className="mt-4">
          <Alerta tipo="erro" titulo="Não foi possível carregar o impacto">
            {state.error}
          </Alerta>
        </div>
      ) : !d || empty ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-lg text-slate-700">Ainda não há dados neste período. Tente um período maior.</p>
      ) : (
        <>
          <div className="mt-4">
            <Alerta tipo="info" titulo="Correlação, não causa">
              {d.aviso || 'Isto mostra correlação, não causa.'} Grupos com menos de {d.min_grupo} pessoas não mostram números, para proteger a privacidade.
            </Alerta>
          </div>
          <MatchingBlock m={d.matching} min={d.min_grupo} />
          {d.comparacoes.map(c => (
            <ComparisonBlock key={c.criterio} c={c} min={d.min_grupo} />
          ))}
          <p className="mt-4 text-base text-slate-600">
            {d.visualizacoes_desde
              ? `Perfis abertos e aparições em busca são contados desde ${fmtDate(d.visualizacoes_desde)}.`
              : 'Perfis abertos e aparições em busca começaram a ser contados agora; ainda não há registros.'}
          </p>
        </>
      )}
    </section>
  )
}

function MatchingBlock({ m, min }: { m: MatchingImpact; min: number }) {
  const series: Series[] = [
    { key: 'antes', label: 'Antes da 1ª melhoria', color: SERIES_COLORS.neutral },
    { key: 'depois', label: 'Hoje', color: SERIES_COLORS.s1 }
  ]
  const rows = [
    { id: 'top', label: `Média das ${m.top_n} vagas abertas mais compatíveis`, antes: m.media_antes, depois: m.media_depois },
    ...(m.mesmas_vagas > 0 ? [{ id: 'mesmas', label: 'Mesmas vagas, que seguem abertas', antes: m.mesmas_media_antes, depois: m.mesmas_media_depois }] : [])
  ]
  return (
    <div className="mt-6">
      <h3 className="text-xl font-bold text-slate-900">Compatibilidade com as vagas antes e depois das melhorias</h3>
      <p className="mt-1 text-base text-slate-600">
        Pessoas que aceitaram a primeira melhoria neste período: {m.com_foto}. Com medição de hoje: {m.comparaveis}.
        {m.desde && ` Medição guardada desde ${fmtDate(m.desde)}.`}
      </p>
      {m.oculto ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-lg text-slate-700">
          {m.comparaveis === 0 ? 'Ninguém para comparar neste período.' : `Só ${pessoas(m.comparaveis)} para comparar.`} Os números aparecem a partir de {min} pessoas.
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
            <StatCard label="Compatibilidade antes" value={pct(m.media_antes)} hint={`média das ${m.top_n} melhores vagas`} />
            <StatCard label="Compatibilidade hoje" value={pct(m.media_depois)} hint={`média das ${m.top_n} melhores vagas`} />
            <StatCard label="Diferença" value={signed(m.variacao)} hint="pontos percentuais" />
            <StatCard label="Perfis que melhoraram" value={`${m.melhoraram} de ${m.comparaveis}`} hint={`${m.iguais} ficaram iguais · ${m.pioraram} caíram`} />
          </div>
          {m.mesmas_vagas > 0 && (
            <p className="mt-3 text-base text-slate-600">
              Nas mesmas vagas: posição média {formatNumber(m.posicao_media_antes)}ª antes e {formatNumber(m.posicao_media_depois)}ª hoje (1ª = mais compatível).
            </p>
          )}
          <ChartWithTable
            label="compatibilidade antes e depois"
            chart={<HorizontalBars series={series} max={100} unit="%" rows={rows.map(r => ({ label: r.label, values: { antes: r.antes, depois: r.depois } }))} />}
            table={
              <DataTable<(typeof rows)[number]>
                caption="Compatibilidade média com as vagas abertas antes da primeira melhoria e hoje (0 a 100%)"
                rows={rows}
                rowKey={r => r.id}
                columns={[
                  { key: 'l', label: 'Vagas comparadas', render: r => r.label },
                  { key: 'a', label: 'Antes', numeric: true, render: r => pct(r.antes) },
                  { key: 'd', label: 'Hoje', numeric: true, render: r => pct(r.depois) },
                  { key: 'x', label: 'Diferença', numeric: true, render: r => signed(r.depois - r.antes) }
                ]}
              />
            }
          />
          <p className="mt-2 text-base text-slate-600">As vagas abertas mudam com o tempo; por isso mostramos também as mesmas vagas.</p>
        </>
      )}
    </div>
  )
}

type Row = { chave: string; rotulo: string; com: ImpactGroup; sem: ImpactGroup }

function ComparisonBlock({ c, min }: { c: ImpactComparison; min: number }) {
  const com = c.grupos.find(g => g.grupo === 'com')
  const sem = c.grupos.find(g => g.grupo === 'sem')
  if (!com || !sem) return null
  const hidden = [com, sem].filter(g => g.oculto)
  const metric = (g: ImpactGroup, chave: string) => g.metricas.find(m => m.chave === chave)
  const rows: Row[] = com.metricas.map(m => ({ chave: m.chave, rotulo: m.rotulo, com, sem }))
  const cell = (g: ImpactGroup, chave: string) => {
    const m = metric(g, chave)
    return m ? `${formatNumber(m.media_por_perfil)} por pessoa · ${pct(m.taxa_perfis)} com pelo menos 1` : '—'
  }
  const series: Series[] = [
    { key: 'com', label: com.rotulo, color: SERIES_COLORS.s1 },
    { key: 'sem', label: sem.rotulo, color: SERIES_COLORS.neutral }
  ]
  return (
    <div className="mt-8">
      <h3 className="text-xl font-bold text-slate-900">{c.titulo}</h3>
      <p className="mt-1 text-base text-slate-600">
        {com.rotulo}: {pessoas(com.n)} · {sem.rotulo}: {pessoas(sem.n)}
      </p>
      {hidden.length > 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-lg text-slate-700">
          {hidden.map(g => `“${g.rotulo}” tem ${pessoas(g.n)}`).join(' e ')}. A comparação aparece quando cada grupo tiver pelo menos {min} pessoas.
        </p>
      ) : (
        <>
          <p className="mt-2 text-base text-slate-600">Barras: porcentagem de pessoas de cada grupo com pelo menos um caso no período.</p>
          <ChartWithTable
            label={`comparação: ${c.titulo.toLowerCase()}`}
            chart={
              <HorizontalBars
                series={series}
                max={100}
                unit="%"
                rows={rows.map(r => ({
                  label: r.rotulo,
                  values: { com: metric(com, r.chave)?.taxa_perfis ?? 0, sem: metric(sem, r.chave)?.taxa_perfis ?? 0 },
                  note: `Média por pessoa: ${formatNumber(metric(com, r.chave)?.media_por_perfil ?? 0)} × ${formatNumber(metric(sem, r.chave)?.media_por_perfil ?? 0)}`
                }))}
              />
            }
            table={
              <DataTable<Row>
                caption={`${c.titulo}: ${com.rotulo} (${pessoas(com.n)}) e ${sem.rotulo} (${pessoas(sem.n)}) no período`}
                rows={rows}
                rowKey={r => r.chave}
                columns={[
                  { key: 'i', label: 'Indicador', render: r => r.rotulo },
                  { key: 'c', label: com.rotulo, numeric: true, render: r => cell(com, r.chave) },
                  { key: 's', label: sem.rotulo, numeric: true, render: r => cell(sem, r.chave) }
                ]}
              />
            }
          />
          <p className="mt-2 text-base text-slate-600">
            Interesses aceitos sobre os recebidos: {pct(com.taxa_aceite_interesse)} ({com.rotulo.toLowerCase()}) e {pct(sem.taxa_aceite_interesse)} ({sem.rotulo.toLowerCase()}).
          </p>
        </>
      )}
    </div>
  )
}
