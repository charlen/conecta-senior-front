import { useEffect, useState } from 'react'
import { candidateSearchApi } from '../../services/candidateSearchApi'
import type { MyInterestsResponse } from '../../types/candidateSearch'
import { pendingInterestsText } from '../../utils/interest'

/**
 * Notice on the candidate home: companies waiting for an answer (CS-1073).
 * Shows nothing while loading, on error or when no company showed interest.
 */
export function InteressesAviso() {
  const [data, setData] = useState<MyInterestsResponse | null>(null)

  useEffect(() => {
    let active = true
    candidateSearchApi.myInterests().then(d => active && setData(d)).catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  if (!data || data.total === 0) return null
  if (data.pending_count === 0) {
    return (
      <a href="/interesses" className="block rounded-2xl text-xl font-semibold text-primary underline focus:outline-none focus:ring-4 focus:ring-primary/30" data-testid="interests-link">
        Ver empresas interessadas em você ({data.total})
      </a>
    )
  }
  return (
    <section aria-labelledby="aviso-interesses" className="rounded-3xl border-2 border-amber-600 bg-amber-50 p-6 md:p-8 space-y-3" data-testid="interests-notice">
      <h2 id="aviso-interesses" className="text-2xl font-bold text-amber-950">{pendingInterestsText(data.pending_count)}</h2>
      <p className="text-xl text-amber-950">Veja quem são e decida se quer liberar seu contato. Sem o seu aceite, a empresa não vê seu e-mail, telefone nem foto.</p>
      <a href="/interesses" className="inline-flex min-h-[56px] items-center justify-center rounded-2xl bg-[#2563eb] px-8 py-4 text-xl font-semibold text-white shadow-sm hover:brightness-95 focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30">
        Ver interesses
      </a>
    </section>
  )
}
