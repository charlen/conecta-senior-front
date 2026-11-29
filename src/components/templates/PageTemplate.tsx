import { ReactNode } from 'react'

/**
 * Candidate page shell. On phones the content uses the full width (no outer card, so inner
 * cards don't stack borders and padding); from `md` up it sits in a single white card.
 */
export function PageTemplate({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white md:bg-slate-50">
      <div className="max-w-5xl mx-auto px-4 py-6 md:px-10 md:py-12">
        <main className="md:bg-white md:rounded-[2.5rem] md:border md:border-slate-200 md:shadow-[0_10px_40px_-12px_rgba(0,0,0,0.08)] md:p-12 lg:p-16">
          {children}
        </main>
      </div>
    </div>
  )
}
