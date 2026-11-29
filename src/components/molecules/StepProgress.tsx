type StepProgressProps = {
  /** 0-based index of the current step */
  current: number
  /** Short name of each step, in order */
  steps: string[]
  /** Accessible name of the list */
  label?: string
}

/**
 * "Passo X de N" + segmented bar, the same pattern as the sign-up (AuthStepTemplate), with
 * the step names under each segment (from `sm`) and `aria-current="step"` on the current one.
 */
export function StepProgress({ current, steps, label = 'Etapas' }: StepProgressProps) {
  const total = steps.length
  return (
    <div data-testid="step-progress">
      <p className="text-base font-semibold text-slate-700">
        Passo {current + 1} de {total}
        <span className="text-slate-500 font-normal"> · {steps[current]}</span>
      </p>
      <ol aria-label={label} className="mt-2 flex gap-2">
        {steps.map((name, i) => {
          const state = i < current ? 'concluída' : i === current ? 'atual' : 'a fazer'
          return (
            <li key={name} aria-current={i === current ? 'step' : undefined} className="flex-1 min-w-0">
              <span aria-hidden="true" className={`block h-2 rounded-full ${i <= current ? 'bg-primary' : 'bg-slate-200'}`} />
              <span aria-hidden="true" className={`mt-1.5 hidden sm:block truncate text-sm ${i === current ? 'font-bold text-slate-900' : i < current ? 'text-slate-700' : 'text-slate-500'}`}>
                {name}
              </span>
              <span className="sr-only">{`${i + 1}. ${name} (${state})`}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
