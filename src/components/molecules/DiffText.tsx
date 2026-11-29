import type { DiffPart } from '../../utils/textDiff'

/**
 * Text with the changed words highlighted. ANTES uses `removed` (red, crossed out),
 * DEPOIS uses `added` (green, bold). Screen readers read the full text in order.
 */
export function DiffText({ parts, empty = '(vazio)' }: { parts: DiffPart[]; empty?: string }) {
  if (parts.length === 0 || parts.every(p => !p.text.trim())) {
    return <span className="italic text-slate-700">{empty}</span>
  }
  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'added' ? (
          <ins key={i} className="rounded bg-green-100 px-0.5 font-semibold text-green-900 no-underline">{p.text}</ins>
        ) : p.kind === 'removed' ? (
          <del key={i} className="rounded bg-red-100 px-0.5 text-red-900 decoration-2">{p.text}</del>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </>
  )
}
