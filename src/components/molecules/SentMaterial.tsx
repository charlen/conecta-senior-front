import { useId, useState } from 'react'
import { Button } from '../atoms/Button'
import { jobPrepApi } from '../../services/jobPrepApi'
import type { CompanyMaterial } from '../../types/jobPrep'

/**
 * Company view (#971 #972): the adapted résumé and the cover letter the candidate
 * chose to send with the application. Loaded only when opened.
 */
export function SentMaterial({ jobId, profileId, name }: { jobId: string; profileId: string; name: string }) {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<CompanyMaterial | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const panelId = useId()

  const toggle = async () => {
    const next = !open
    setOpen(next)
    if (!next || data || loading) return
    setLoading(true)
    setError(null)
    try {
      setData(await jobPrepApi.companyMaterial(jobId, profileId))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const cv = data?.curriculo
  return (
    <section className="space-y-3 border-t border-slate-100 pt-4" aria-label={`Currículo e carta enviados por ${name}`}>
      <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600">Currículo e carta enviados</h3>
      <p className="text-base text-slate-700">{name.split(' ')[0] || 'O candidato'} preparou um currículo e/ou uma carta para esta vaga.</p>
      <Button size="md" variant="secondary" aria-expanded={open} aria-controls={panelId} onClick={toggle}>
        {open ? 'Esconder currículo e carta' : 'Ver currículo e carta enviados'}
      </Button>
      {open && (
        <div id={panelId} className="space-y-4" aria-busy={loading}>
          {loading && <p className="text-base text-slate-700">Carregando…</p>}
          {error && <p role="alert" className="rounded-xl border-2 border-red-700 bg-red-50 px-4 py-3 text-base text-red-900">{error}</p>}
          {data && !cv && !data.carta && <p className="text-base text-slate-700">O candidato não enviou mais nada com a candidatura.</p>}
          {data?.carta && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-base font-bold text-slate-900">Carta de apresentação</h4>
              <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-slate-900">{data.carta}</p>
            </div>
          )}
          {cv && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h4 className="text-base font-bold text-slate-900">Currículo para esta vaga</h4>
              {cv.headline && <p className="text-base font-semibold text-slate-900">{cv.headline}</p>}
              {cv.summary && <p className="whitespace-pre-line text-base leading-relaxed text-slate-800">{cv.summary}</p>}
              {cv.experiences.length > 0 && (
                <ul className="space-y-2">
                  {cv.experiences.map((e, i) => (
                    <li key={i} className="text-base text-slate-800">
                      <span className="font-semibold text-slate-900">{[e.role, e.company].filter(Boolean).join(' — ')}</span>
                      {e.description && <span className="block whitespace-pre-line">{e.description}</span>}
                    </li>
                  ))}
                </ul>
              )}
              {cv.skills.length > 0 && <p className="text-base text-slate-800"><span className="font-semibold">Habilidades:</span> {cv.skills.join(', ')}</p>}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
