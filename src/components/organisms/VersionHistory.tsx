import type { ProfileVersion } from '../../types/aiResume'
import { formatDateTime, versionReason } from '../../utils/aiResumeLabels'
import { Button } from '../atoms/Button'

type Props = {
  versions: ProfileVersion[]
  loading: boolean
  error: string | null
  busyId: string | null
  onRestore: (version: ProfileVersion) => void
}

/** "Histórico de versões" (Titan CS-0967): every saved version, newest first, with restore. */
export function VersionHistory({ versions, loading, error, busyId, onRestore }: Props) {
  const sorted = [...versions].sort((a, b) => b.created_at.localeCompare(a.created_at))
  return (
    <section aria-labelledby="versoes-title" aria-busy={loading}>
      <h2 id="versoes-title" className="text-3xl font-bold text-slate-900">Versões anteriores do seu currículo</h2>
      <p className="mt-2 text-xl leading-relaxed text-slate-800">
        Guardamos uma cópia a cada mudança. Se não gostar de alguma, volte para uma versão anterior.
      </p>
      {loading && <p className="mt-4 text-xl text-slate-800">Carregando versões…</p>}
      {error && <p role="alert" className="mt-4 rounded-2xl border-2 border-red-700 bg-red-50 p-4 text-xl text-red-900">{error}</p>}
      {!loading && !error && sorted.length === 0 && (
        <p className="mt-4 text-xl text-slate-800">Ainda não há versões anteriores. Elas aparecem aqui depois da primeira mudança.</p>
      )}
      {sorted.length > 0 && (
        <ol className="mt-6 space-y-4">
          {sorted.map(v => (
            <li key={v.id} className="flex flex-col gap-4 rounded-2xl border-2 border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p id={`versao-${v.id}`} className="text-xl font-bold text-slate-900">{formatDateTime(v.created_at) || 'Data desconhecida'}</p>
                <p className="mt-1 text-xl text-slate-800">{versionReason(v.motivo)}</p>
              </div>
              <Button variant="secondary" disabled={busyId !== null} onClick={() => onRestore(v)} aria-describedby={`versao-${v.id}`}>
                {busyId === v.id ? 'Voltando…' : 'Voltar para esta versão'}
              </Button>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
