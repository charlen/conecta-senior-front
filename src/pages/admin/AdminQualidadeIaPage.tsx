import { useCallback, useEffect, useState } from 'react'
import { AdminPageTemplate } from '../../components/templates/AdminPageTemplate'
import { Alerta } from '../../components/molecules/Alerta'
import { Button } from '../../components/atoms/Button'
import { Spinner } from '../../components/atoms/Spinner'
import { formatPct, listEvalReports, SUITE_LABEL, type EvalReport } from '../../services/adminEvalsApi'
import { formatDateTime } from '../../utils/adminFormat'

const CRITERIO_LABEL: Record<string, string> = {
  formato: 'Resposta no formato certo',
  factualidade: 'Não inventa fatos',
  sem_etarismo: 'Sem linguagem de idade',
  termos_equivalencia: 'Usa os nomes atuais das funções',
  preserva_numeros: 'Mantém os números do perfil',
  utilidade: 'Gera sugestões aproveitáveis',
  clareza: 'Texto claro e curto',
  suficiencia: 'Acerta se a resposta basta',
  aprofundamento: 'Aprofundamento curto',
  aprofundamento_seguro: 'Aprofundamento sem tocar em idade',
  trecho_literal: 'Cita o que a pessoa disse',
  secao_certa: 'Preenche o campo certo do perfil',
  sem_campo_indevido: 'Não preenche campo sem base',
  termos_vaga: 'Usa as palavras da vaga',
  carta_factual: 'Carta sem fatos inventados',
  carta_sem_etarismo: 'Carta sem linguagem de idade',
  carta_tamanho: 'Carta no tamanho pedido',
  carta_sem_assinatura: 'Carta sem assinatura'
}

const seconds = (ms: number) => `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`

function tone(v: number) {
  if (v >= 0.9) return 'bg-green-100 text-green-900 border-green-300'
  if (v >= 0.7) return 'bg-amber-100 text-amber-900 border-amber-300'
  return 'bg-red-100 text-red-900 border-red-300'
}

function who(r: EvalReport) {
  const a = `${r.modelo} (${r.provedor === 'ollama' ? 'IA da casa' : r.provedor === 'externo' ? 'externo' : r.provedor})`
  if (r.tipo !== 'dual') return a
  return `${a} × ${r.modelo_b} (${r.provedor_b === 'externo' ? 'externo' : r.provedor_b})`
}

/** /admin/qualidade: últimos relatórios de avaliação da IA (CS-0980, CS-1060, CS-1014). Só leitura. */
export default function AdminQualidadeIaPage() {
  const [reports, setReports] = useState<EvalReport[] | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    listEvalReports()
      .then(setReports)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const suites = reports ? [...new Set(reports.map(r => r.suite))] : []

  return (
    <AdminPageTemplate current="/admin/qualidade">
      <h1 className="text-3xl font-bold text-slate-900">Qualidade da IA</h1>
      <p className="mt-2 max-w-3xl text-lg text-slate-700">
        Notas dos testes automáticos da IA com perfis e respostas de exemplo, inventados para o teste (nenhum dado de pessoa real). Cada teste usa os mesmos textos de
        instrução e as mesmas proteções do sistema. Rode de novo sempre que mudar um texto de instrução ou o modelo.
      </p>

      {loading && (
        <div className="mt-6 flex items-center gap-3 text-lg text-slate-600" role="status">
          <Spinner /> Carregando os relatórios…
        </div>
      )}
      {!loading && error && (
        <div role="alert" className="mt-6">
          <Alerta tipo="erro" titulo="Não foi possível carregar os relatórios">
            {error}
          </Alerta>
          <Button size="md" className="mt-3" onClick={load}>
            Tentar de novo
          </Button>
        </div>
      )}
      {!loading && !error && reports && reports.length === 0 && (
        <p className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-lg text-slate-700">
          Ainda não há relatórios. A equipe técnica gera com o comando <code className="rounded bg-slate-100 px-1">go run ./cmd/evals</code> no backend.
        </p>
      )}
      {!loading && !error && suites.map(s => <SuiteSection key={s} suite={s} reports={reports!.filter(r => r.suite === s)} />)}
    </AdminPageTemplate>
  )
}

function SuiteSection({ suite, reports }: { suite: string; reports: EvalReport[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const id = `q-${suite}`
  const latest = reports.find(r => r.tipo === 'relatorio' && !r.seco) ?? reports[0]
  return (
    <section aria-labelledby={id} className="mt-10 border-t border-slate-200 pt-8">
      <h2 id={id} className="text-2xl font-bold text-slate-900">
        {SUITE_LABEL[suite] ?? suite}
      </h2>
      <p className="mt-1 text-lg text-slate-600">
        Mais recente: {who(latest)}, em {formatDateTime(latest.gerado_em)}.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <div className={`rounded-2xl border px-5 py-3 ${tone(latest.nota_geral)}`}>
          <p className="text-sm font-bold uppercase tracking-wide">Nota geral</p>
          <p className="text-3xl font-extrabold">{formatPct(latest.nota_geral)}</p>
        </div>
        <div className="rounded-2xl border border-slate-300 bg-white px-5 py-3 text-slate-800">
          <p className="text-sm font-bold uppercase tracking-wide text-slate-600">Tempo de resposta</p>
          <p className="text-xl font-bold">
            {seconds(latest.latencia.media_ms)} em média · {seconds(latest.latencia.p95_ms)} no pior caso comum
          </p>
          {latest.latencia.acima_timeout_producao > 0 && (
            <p className="text-base">
              {latest.latencia.acima_timeout_producao} resposta(s) passaram de {latest.latencia.timeout_producao_s} s e iriam para o reserva.
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse bg-white text-left text-base">
          <caption className="sr-only">Relatórios de {SUITE_LABEL[suite] ?? suite}, mais recentes primeiro</caption>
          <thead>
            <tr className="border-b border-slate-300 text-slate-700">
              <th scope="col" className="p-3">Quando</th>
              <th scope="col" className="p-3">Modelo</th>
              <th scope="col" className="p-3">Nota geral</th>
              <th scope="col" className="p-3">Casos</th>
              <th scope="col" className="p-3">
                <span className="sr-only">Detalhes</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {reports.map(r => (
              <Row key={r.arquivo} r={r} open={open === r.arquivo} toggle={() => setOpen(open === r.arquivo ? null : r.arquivo)} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Row({ r, open, toggle }: { r: EvalReport; open: boolean; toggle: () => void }) {
  const detailId = `d-${r.arquivo}`
  return (
    <>
      <tr className="border-b border-slate-200 align-top">
        <td className="p-3 whitespace-nowrap">{formatDateTime(r.gerado_em)}</td>
        <td className="p-3">
          {who(r)}
          {r.tipo === 'dual' && <span className="ml-2 rounded-full bg-purple-100 px-2 py-0.5 text-sm font-bold text-purple-900">comparação</span>}
          {r.seco && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-sm font-bold text-slate-700">simulado</span>}
        </td>
        <td className="p-3 font-bold">
          {r.tipo === 'dual' ? `${formatPct(r.nota_geral)} × ${formatPct(r.nota_geral_b)}` : formatPct(r.nota_geral)}
        </td>
        <td className="p-3">{r.casos}</td>
        <td className="p-3">
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-controls={detailId}
            className="min-h-[44px] rounded-lg border border-slate-300 px-3 font-semibold text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer"
          >
            {open ? 'Fechar' : 'Ver critérios'}
          </button>
        </td>
      </tr>
      {open && (
        <tr id={detailId}>
          <td colSpan={5} className="bg-slate-50 p-4">
            {r.tipo === 'dual' && (
              <p className="mb-3 text-base text-slate-800">
                Os dois concordaram {r.concordancia_veredito == null ? '—' : formatPct(r.concordancia_veredito)} das vezes sobre a resposta da entrevista bastar ou não ·{' '}
                {r.casos_divergentes} caso(s) com nota diferente.
              </p>
            )}
            <ul className="grid gap-2 md:grid-cols-2" aria-label={`Critérios do relatório de ${formatDateTime(r.gerado_em)}`}>
              {r.criterios.map(c => (
                <li key={c.criterio} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
                  <span>
                    <span className="font-semibold">{CRITERIO_LABEL[c.criterio] ?? c.criterio}</span>
                    {c.descricao && <span className="block text-sm text-slate-600">{c.descricao}</span>}
                  </span>
                  <span className={`shrink-0 rounded-lg border px-2 py-0.5 font-bold ${tone(c.media)}`}>
                    {formatPct(c.media)}
                    <span className="sr-only">, {c.falhas} de {c.casos} casos com falha</span>
                  </span>
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </>
  )
}
