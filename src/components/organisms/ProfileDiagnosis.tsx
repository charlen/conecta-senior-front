import type { Diagnosis } from '../../types/aiResume'
import type { CandidateExperience } from '../../types/candidate'
import { sectionLabel } from '../../utils/aiResumeLabels'
import { ScoreGauge } from '../molecules/ScoreGauge'

type Props = {
  diagnosis: Diagnosis
  /** Experiences of the profile, to name where a transferable skill came from */
  experiences: CandidateExperience[]
}

/** "Seu perfil hoje" (Titan CS-0955): score, what is missing, gaps vs. jobs, transferable skills. */
export function ProfileDiagnosis({ diagnosis, experiences }: Props) {
  const { score, secoes, lacunas, transferiveis } = diagnosis
  const pending = secoes.filter(s => s.faltando.length > 0)
  const done = secoes.filter(s => s.faltando.length === 0)

  return (
    <section aria-labelledby="diag-title" className="space-y-10">
      <h2 id="diag-title" className="scroll-mt-28 text-3xl font-bold text-slate-900">Seu perfil hoje</h2>

      <div className="grid items-start gap-8 md:grid-cols-[auto_1fr]">
        <div className="rounded-3xl border-2 border-slate-200 p-6">
          <ScoreGauge score={score} />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-slate-900">O que falta</h3>
          {pending.length === 0 ? (
            <p className="mt-3 text-xl text-slate-800">Nada importante falta no seu currículo.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {pending.map(s => (
                <li key={s.secao} className="rounded-2xl bg-amber-50 border-2 border-amber-600 p-5">
                  <p className="text-xl font-bold text-slate-900">{sectionLabel(s.secao)}</p>
                  <ul className="mt-2 list-disc space-y-1 pl-6 text-xl leading-relaxed text-slate-800">
                    {s.faltando.map(f => <li key={f}>{f}</li>)}
                  </ul>
                </li>
              ))}
            </ul>
          )}
          {done.length > 0 && (
            <p className="mt-4 text-xl text-slate-800">
              <span aria-hidden="true" className="font-bold text-green-800">✓ </span>
              Em dia: {done.map(s => sectionLabel(s.secao)).join(', ')}.
            </p>
          )}
        </div>
      </div>

      {lacunas.length > 0 && (
        <div>
          <h3 className="text-2xl font-bold text-slate-900">O que as vagas parecidas com você pedem</h3>
          <ul className="mt-4 space-y-4">
            {lacunas.map(l => (
              <li key={l.habilidade} className="rounded-2xl border-2 border-slate-200 p-5">
                <p className="text-xl leading-relaxed text-slate-900">
                  Vagas parecidas pedem: <strong>{l.habilidade}</strong>
                </p>
                {l.aparece_como && (
                  <p className="mt-2 text-xl leading-relaxed text-slate-800">
                    No seu currículo isso aparece como “{l.aparece_como}”. Vale usar o mesmo nome que as vagas.
                  </p>
                )}
                {l.vagas.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-3" aria-label={`Vagas que pedem ${l.habilidade}`}>
                    {l.vagas.map(v => (
                      <li key={v.id}>
                        <a
                          href={`/vagas#job-${v.id}`}
                          className="inline-flex min-h-[48px] items-center rounded-xl border-2 border-[#2563eb] px-4 text-lg font-semibold text-[#1d4ed8] underline-offset-4 hover:underline focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30"
                        >
                          Ver vaga: {v.titulo || 'sem título'}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xl leading-relaxed text-slate-800">
            Quer aprender alguma delas?{' '}
            <a href="/aprender" className="font-semibold text-[#1d4ed8] underline underline-offset-4 focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30">
              Ver cursos gratuitos para essas habilidades
            </a>
          </p>
        </div>
      )}

      {transferiveis.length > 0 && (
        <div>
          <h3 className="text-2xl font-bold text-slate-900">Você já sabe fazer, mesmo sem ter escrito</h3>
          <p className="mt-2 text-xl text-slate-800">Encontramos estas habilidades no que você contou das suas experiências.</p>
          <ul className="mt-4 space-y-4">
            {transferiveis.map(t => {
              const exp = experiences[t.evidencia.experiencia_indice]
              return (
                <li key={t.habilidade} className="rounded-2xl border-2 border-green-700 bg-green-50 p-5">
                  <p className="text-xl font-bold text-slate-900">{t.habilidade}</p>
                  {t.evidencia.trecho && (
                    <figure className="mt-3">
                      <blockquote className="border-l-4 border-green-700 pl-4 text-xl italic leading-relaxed text-slate-800">
                        “{t.evidencia.trecho}”
                      </blockquote>
                      {exp?.role && (
                        <figcaption className="mt-2 text-lg text-slate-700">
                          Da sua experiência como {exp.role}{exp.company ? ` em ${exp.company}` : ''}
                        </figcaption>
                      )}
                    </figure>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
