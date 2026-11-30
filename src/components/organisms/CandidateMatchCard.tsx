import { Avatar } from '../atoms/Avatar'
import { SentMaterial } from '../molecules/SentMaterial'
import type { JobCandidate } from '../../types/jobCandidates'
import { mailtoHref, telHref, whatsappHref } from '../../utils/contact'

type CandidateMatchCardProps = {
  candidate: JobCandidate
  jobTitle: string
  position: number
  /** Job of the list: the profile opens with the compatibility with it and links back */
  jobId?: string
}

const MAX_SKILLS = 8

function matchTone(percent: number) {
  if (percent >= 80) return { box: 'bg-emerald-50 border-emerald-300 text-emerald-900', label: 'Muito compatível' }
  if (percent >= 60) return { box: 'bg-blue-50 border-blue-300 text-blue-900', label: 'Compatível' }
  return { box: 'bg-slate-50 border-slate-300 text-slate-800', label: 'Pouco compatível' }
}

const linkBase =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-base font-semibold rounded-xl min-h-[48px] shadow-sm transition-all focus:outline-none focus:ring-4 focus:ring-[#2563eb]/30'

/** Candidate card on the company side: who they are, how compatible, and how to reach them. */
export function CandidateMatchCard({ candidate: c, jobTitle, position, jobId }: CandidateMatchCardProps) {
  const tone = matchTone(c.percent)
  const name = c.full_name || 'Candidato sem nome'
  const location = [c.city, c.state].filter(Boolean).join(' / ')
  const firstName = name.split(' ')[0]
  const greeting = `Olá, ${firstName}! Vimos seu perfil no Conecta Sênior e gostaríamos de conversar sobre a vaga "${jobTitle}".`
  const mail = mailtoHref(c.email, `Vaga: ${jobTitle}`)
  const tel = telHref(c.phone)
  const whats = whatsappHref(c.phone, greeting)
  const headingId = `candidate-${c.profile_id}`
  const extraSkills = c.skills.length - MAX_SKILLS

  return (
    <article
      aria-labelledby={headingId}
      className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 space-y-5"
      data-testid="candidate-card"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-center gap-4">
          <Avatar src={c.photo_url || null} name={name} size="md" />
          <div className="min-w-0">
            <p className="text-lg text-slate-500">{position}º mais compatível</p>
            {c.applied && (
              <p className="mt-1 mb-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-0.5 text-lg font-semibold text-emerald-900">
                <span aria-hidden="true">✓</span>
                Candidatou-se{c.applied_at ? ` em ${new Date(c.applied_at).toLocaleDateString('pt-BR')}` : ''}
              </p>
            )}
            <h2 id={headingId} className="text-xl font-bold text-slate-900 break-words">{name}</h2>
            {c.headline && <p className="text-base text-slate-700">{c.headline}</p>}
            {location && <p className="text-lg text-slate-600">{location}</p>}
          </div>
        </div>
        <div
          className={`shrink-0 self-start rounded-xl border px-4 py-3 text-center ${tone.box}`}
          aria-label={`${c.percent}% compatível com a vaga`}
        >
          <p className="text-3xl font-extrabold leading-none tabular-nums">{c.percent}%</p>
          <p className="mt-1 text-lg font-semibold">compatível</p>
          <p className="text-lg">{tone.label}</p>
        </div>
      </div>

      {c.summary && <p className="text-base text-slate-700 leading-relaxed">{c.summary}</p>}

      {c.skills.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-lg font-bold uppercase tracking-wide text-slate-600">Habilidades</h3>
          <ul className="flex flex-wrap gap-2">
            {c.skills.slice(0, MAX_SKILLS).map(skill => (
              <li key={skill} className="px-3 py-1 rounded-full bg-slate-100 text-lg text-slate-800">{skill}</li>
            ))}
            {extraSkills > 0 && <li className="px-3 py-1 text-lg text-slate-500">e mais {extraSkills}</li>}
          </ul>
        </section>
      )}

      {c.experiences.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-lg font-bold uppercase tracking-wide text-slate-600">Experiências principais</h3>
          <ul className="space-y-2">
            {c.experiences.map((e, i) => (
              <li key={`${e.role}-${e.company}-${i}`} className="border-l-4 border-primary/30 pl-3">
                <p className="text-base font-semibold text-slate-900">{[e.role, e.company].filter(Boolean).join(' · ')}</p>
                {e.period && <p className="text-lg text-slate-600">{e.period}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <a
        href={`/empresa/candidatos/${encodeURIComponent(c.profile_id)}${jobId ? `?vaga=${encodeURIComponent(jobId)}` : ''}`}
        className="inline-flex min-h-[48px] items-center text-base font-semibold text-primary underline hover:no-underline focus:outline-none focus:ring-4 focus:ring-primary/30 rounded"
        aria-label={`Ver perfil completo de ${name}`}
      >
        Ver perfil completo
      </a>

      {c.applied && c.material_enviado && jobId && <SentMaterial jobId={jobId} profileId={c.profile_id} name={name} />}

      <section className="space-y-2 border-t border-slate-100 pt-4">
        <h3 className="text-lg font-bold uppercase tracking-wide text-slate-600">Entrar em contato</h3>
        {!c.contact_released ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3" data-testid="contact-protected">
            <p className="text-base font-semibold text-slate-900">Contato liberado após candidatura ou aceite</p>
            <p className="text-lg text-slate-700">
              {c.interest_status === 'pending'
                ? 'Você já demonstrou interesse. O contato aparece quando a pessoa aceitar.'
                : c.interest_status === 'declined'
                  ? 'A pessoa preferiu não seguir agora.'
                  : 'Abra o perfil completo e use “Demonstrar interesse”: se a pessoa aceitar, e-mail, telefone e foto aparecem aqui.'}
            </p>
          </div>
        ) : mail || tel || whats ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {whats && (
              <a href={whats} target="_blank" rel="noopener noreferrer" className={`${linkBase} bg-[#15803d] text-white hover:brightness-95`}
                aria-label={`Conversar com ${name} pelo WhatsApp`}>
                WhatsApp
              </a>
            )}
            {tel && (
              <a href={tel} className={`${linkBase} bg-white border border-slate-300 text-slate-800 hover:bg-slate-50`}
                aria-label={`Ligar ${c.phone} para ${name}`}>
                Ligar {c.phone}
              </a>
            )}
            {mail && (
              <a href={mail} className={`${linkBase} bg-[#2563eb] text-white hover:brightness-95 break-all`}
                aria-label={`Enviar e-mail para ${name}: ${c.email}`}>
                E-mail
              </a>
            )}
          </div>
        ) : (
          <p className="text-base text-slate-500">Este candidato ainda não informou um contato.</p>
        )}
        {c.email && <p className="text-lg text-slate-600 break-all">{c.email}</p>}
      </section>
    </article>
  )
}
