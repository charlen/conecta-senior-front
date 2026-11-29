import type { ScriptStatus } from '../../types/interviewScript'

const STYLE: Record<ScriptStatus, { label: string; className: string }> = {
  draft: { label: 'Rascunho', className: 'bg-amber-100 text-amber-900 border-amber-300' },
  published: { label: 'Publicado', className: 'bg-green-100 text-green-900 border-green-300' },
  archived: { label: 'Arquivado', className: 'bg-slate-100 text-slate-700 border-slate-300' }
}

/** Status pill of an interview script; shows the version when it has one. */
export function ScriptStatusBadge({ status, version }: { status: ScriptStatus; version?: number }) {
  const s = STYLE[status]
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-bold ${s.className}`}>
      {s.label}
      {version ? ` · v${version}` : ''}
    </span>
  )
}
