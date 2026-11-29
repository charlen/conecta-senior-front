import { scoreLabel } from '../../utils/aiResumeLabels'

/** Half-circle gauge with the number in the middle and a plain label below. */
export function ScoreGauge({ score }: { score: number }) {
  const value = Math.min(100, Math.max(0, Math.round(score)))
  const label = scoreLabel(value)
  // Arc length of a half circle with r = 80
  const length = Math.PI * 80
  const color = value >= 70 ? '#15803d' : value >= 40 ? '#1d4ed8' : '#b45309'
  return (
    <figure className="flex flex-col items-center" role="img" aria-label={`Nota do seu currículo: ${value} de 100. ${label}.`}>
      <svg viewBox="0 0 200 116" className="w-60 max-w-full" aria-hidden="true">
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#e2e8f0" strokeWidth="18" strokeLinecap="round" />
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke={color}
          strokeWidth="18"
          strokeLinecap="round"
          strokeDasharray={`${(length * value) / 100} ${length}`}
        />
        <text x="100" y="92" textAnchor="middle" fontSize="44" fontWeight="800" fill="#0f172a">{value}</text>
        <text x="100" y="113" textAnchor="middle" fontSize="15" fill="#334155">de 100</text>
      </svg>
      <figcaption className="mt-2 text-2xl font-bold text-slate-900" aria-hidden="true">{label}</figcaption>
    </figure>
  )
}
