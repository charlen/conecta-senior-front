import { useId, useState, type ReactNode } from 'react'
import { formatNumber } from '../../services/adminMetricsApi'

/**
 * Gráficos simples do painel de métricas (CS-1057/1058/985): barras horizontais em HTML,
 * escondidas do leitor de tela (aria-hidden), sempre acompanhadas de uma tabela com os
 * mesmos números. A tabela fica só para leitor de tela até a pessoa pedir "Ver em tabela".
 */

export type Series = { key: string; label: string; color: string }
export type BarRow = { label: string; values: Record<string, number>; note?: string }

/** Cores das séries (paleta categórica validada, ordem fixa) e o cinza de "antes". */
export const SERIES_COLORS = { s1: '#257de0', s2: '#f47230', s3: '#00b894', neutral: '#94a3b8' }

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-base text-slate-700" aria-hidden="true">
      {series.map(s => (
        <li key={s.key} className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded-sm" style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

/**
 * Barras agrupadas (uma barra por série, lado a lado) ou empilhadas (`stacked`).
 * `max` fixa a escala (ex.: 100 para score); sem ele, usa o maior valor.
 */
export function HorizontalBars({ rows, series, max, stacked = false, unit = '' }: { rows: BarRow[]; series: Series[]; max?: number; stacked?: boolean; unit?: string }) {
  const totals = rows.map(r => (stacked ? series.reduce((a, s) => a + (r.values[s.key] ?? 0), 0) : Math.max(0, ...series.map(s => r.values[s.key] ?? 0))))
  const scale = max ?? Math.max(1, ...totals)
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / scale) * 100))}%`
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <Legend series={series} />
      {rows.map((r, i) => (
        <div key={r.label + i} className="grid gap-1 md:grid-cols-[minmax(8rem,14rem)_1fr] md:items-center md:gap-4">
          <div className="text-base font-semibold text-slate-800 leading-snug">{r.label}</div>
          {stacked ? (
            <div className="flex items-center gap-2">
              <div className="flex h-7 flex-1 overflow-hidden rounded bg-slate-100">
                {series.map(s => {
                  const v = r.values[s.key] ?? 0
                  return v > 0 ? (
                    <div
                      key={s.key}
                      title={`${s.label}: ${formatNumber(v)}${unit}`}
                      className="h-full border-r-2 border-white last:border-r-0"
                      style={{ width: pct(v), background: s.color }}
                    />
                  ) : null
                })}
              </div>
              <span className="w-16 shrink-0 text-right text-base font-bold text-slate-900">{formatNumber(totals[i])}{unit}</span>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {series.map(s => {
                const v = r.values[s.key] ?? 0
                return (
                  <div key={s.key} className="flex items-center gap-2" title={`${s.label}: ${formatNumber(v)}${unit}`}>
                    <div className="h-5 flex-1 rounded bg-slate-100">
                      <div className="h-full rounded-r" style={{ width: pct(v), background: s.color, minWidth: v > 0 ? 4 : 0 }} />
                    </div>
                    <span className="w-16 shrink-0 text-right text-base font-bold text-slate-900">
                      {formatNumber(v)}
                      {unit}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
          {r.note && <div className="text-sm text-slate-600 md:col-start-2">{r.note}</div>}
        </div>
      ))}
    </div>
  )
}

export type Column<T> = { key: string; label: string; render: (row: T) => ReactNode; numeric?: boolean }

/** Tabela de dados com cabeçalho de linha na primeira coluna. */
export function DataTable<T>({ caption, columns, rows, rowKey }: { caption: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T, i: number) => string }) {
  return (
    // Rolagem lateral no celular: a área recebe foco para rolar com as setas (WCAG 2.1.1).
    <div tabIndex={0} role="group" aria-label={`Tabela: ${caption}`}
      className="overflow-x-auto rounded-xl border border-slate-200 bg-white focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/40">
      <table className="w-full min-w-[32rem] border-collapse text-base">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-slate-50">
          <tr>
            {columns.map(c => (
              <th key={c.key} scope="col" className={`px-3 py-2 font-bold text-slate-700 ${c.numeric ? 'text-right' : 'text-left'}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={rowKey(r, i)} className="border-t border-slate-100">
              {columns.map((c, j) =>
                j === 0 ? (
                  <th key={c.key} scope="row" className="px-3 py-2 text-left font-semibold text-slate-900">
                    {c.render(r)}
                  </th>
                ) : (
                  <td key={c.key} className={`px-3 py-2 text-slate-800 ${c.numeric ? 'text-right tabular-nums' : ''}`}>
                    {c.render(r)}
                  </td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Gráfico + tabela: a tabela é lida pelo leitor de tela e aparece na tela com o botão. */
export function ChartWithTable({ chart, table, label }: { chart: ReactNode; table: ReactNode; label: string }) {
  const [show, setShow] = useState(false)
  const id = useId()
  return (
    <div className="mt-4 flex flex-col gap-3">
      {chart}
      <div>
        <button
          type="button"
          aria-expanded={show}
          aria-controls={id}
          onClick={() => setShow(v => !v)}
          className="min-h-[48px] rounded-lg border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer"
        >
          {show ? 'Esconder tabela' : 'Ver em tabela'}
          <span className="sr-only"> ({label})</span>
        </button>
      </div>
      <div id={id} className={show ? '' : 'sr-only'}>
        {table}
      </div>
    </div>
  )
}

/** Cartão de número em destaque. */
export function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
      <p className="text-base font-semibold text-slate-600">{label}</p>
      <p className="mt-1 text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-base text-slate-600">{hint}</p>}
    </div>
  )
}
