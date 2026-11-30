/**
 * Speed of the interviewer's speech (CS-1069): a slider from 0,5× to 2× with the value and
 * what it means written next to it. 0 (the old "server default") is shown as normal (1×).
 */
export const SPEECH_RATE_MIN = 0.5
export const SPEECH_RATE_MAX = 2

/** "0,9× · um pouco mais devagar" */
export function describeSpeechRate(rate: number): string {
  const r = !Number.isFinite(rate) || rate === 0 ? 1 : rate
  const value = `${r.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}×`
  const meaning = r < 0.85 ? 'bem mais devagar' : r < 1 ? 'um pouco mais devagar' : r === 1 ? 'normal' : r <= 1.15 ? 'um pouco mais rápido' : 'bem mais rápido'
  return `${value} · ${meaning}`
}

type Props = {
  id: string
  value: number
  onChange: (v: number) => void
  disabled?: boolean
  'aria-invalid'?: true
  'aria-describedby'?: string
}

export function SpeechRateInput({ id, value, onChange, disabled, ...aria }: Props) {
  const shown = !Number.isFinite(value) || value === 0 ? 1 : value
  const text = describeSpeechRate(value)
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span aria-hidden="true" className="text-sm text-slate-600">devagar</span>
      <input
        {...aria}
        id={id}
        type="range"
        min={SPEECH_RATE_MIN}
        max={SPEECH_RATE_MAX}
        step={0.05}
        value={shown}
        disabled={disabled}
        aria-valuetext={text}
        onChange={e => onChange(Math.round(Number(e.target.value) * 100) / 100)}
        className="h-12 min-w-[10rem] flex-1 cursor-pointer accent-primary disabled:cursor-not-allowed"
      />
      <span aria-hidden="true" className="text-sm text-slate-600">rápido</span>
      <span className="flex basis-full flex-wrap items-center gap-3">
        <output htmlFor={id} className="text-base font-semibold text-slate-900">
          {text}
        </output>
        {shown !== 1 && !disabled && (
          <button type="button" onClick={() => onChange(1)} className="inline-flex min-h-[48px] items-center rounded px-1 text-base font-semibold text-primary-dark underline underline-offset-4 hover:text-primary focus:outline-none focus:ring-4 focus:ring-primary/30 cursor-pointer">
            Voltar ao normal
          </button>
        )}
      </span>
    </div>
  )
}
