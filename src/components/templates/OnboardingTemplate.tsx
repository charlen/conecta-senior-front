import type { ReactNode } from 'react'

type OnboardingTemplateProps = {
  title: string
  intro?: ReactNode
  children: ReactNode
  /** Navigation (Voltar / Continuar) below the card */
  footer?: ReactNode
}

/** Onboarding screens outside the numbered wizard (/comecar/metodo, /comecar/voz): logo bar, card with h1 + intro, footer. */
export function OnboardingTemplate({ title, intro, children, footer }: OnboardingTemplateProps) {
  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 md:px-6 py-4">
          <p className="text-2xl font-bold text-text-primary">Conecta Sênior</p>
        </div>
      </header>
      <main className="max-w-3xl mx-auto p-4 md:p-6 md:py-10">
        <div className="pt-2 md:pt-10 md:bg-white md:rounded-3xl md:border-2 md:border-slate-200 md:p-10">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-text-primary">{title}</h1>
          {intro && <p className="mt-3 text-xl text-text-secondary leading-relaxed">{intro}</p>}
          <div className="mt-8">{children}</div>
        </div>
        {footer && <div className="mt-6">{footer}</div>}
      </main>
    </div>
  )
}
