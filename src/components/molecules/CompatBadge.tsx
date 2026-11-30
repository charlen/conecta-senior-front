import { percentTone } from '../../utils/interest'

/** Big "88% compatível" box used on the company search and profile. */
export function CompatBadge({ percent, context = 'com a busca' }: { percent: number; context?: string }) {
  const tone = percentTone(percent)
  return (
    <div className={`shrink-0 self-start rounded-xl border px-4 py-3 text-center ${tone.box}`} aria-label={`${percent}% compatível ${context}`}>
      <p className="text-3xl font-extrabold leading-none tabular-nums">{percent}%</p>
      <p className="mt-1 text-sm font-semibold">compatível</p>
      <p className="text-sm">{tone.label}</p>
    </div>
  )
}
