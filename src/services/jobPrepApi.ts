/**
 * "Preparar candidatura" (Titan #971 #972 #974). Contract (conecta-senior-backend README):
 *
 *   GET    /profiles/me/vagas/:id/preparo                       -> JobPrep
 *   POST   /profiles/me/vagas/:id/preparo/curriculo/sugestao    201 TailorProposal | 403 consent_required | 503 ai_unavailable
 *   PUT    /profiles/me/vagas/:id/preparo/curriculo             JobPrep | 422 factuality | info_required | skills_changed
 *   DELETE /profiles/me/vagas/:id/preparo/curriculo             JobPrep
 *   POST   /profiles/me/vagas/:id/preparo/carta/sugestao {tom}  201 LetterProposal
 *   PUT    /profiles/me/vagas/:id/preparo/carta                 JobPrep | 422
 *   DELETE /profiles/me/vagas/:id/preparo/carta                 JobPrep
 *   GET    /profiles/me/curriculo.pdf · /profiles/me/vagas/:id/preparo/curriculo.pdf (application/pdf)
 *
 * Nothing here changes the base profile.
 */
import { aiErrorFrom } from './aiResumeApi'
import type { CandidateProfile } from '../types/candidate'
import type { CompanyMaterial, JobPrep, JobTerm, LetterProposal, LetterTone, SaveLetterInput, SaveTailoredInput, TailorItem, TailorProposal } from '../types/jobPrep'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

const TONES: LetterTone[] = ['cordial', 'formal', 'direto']

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

function headers(json = false): Record<string, string> {
  const token = localStorage.getItem('token')
  if (!token) throw new Error('Sua sessão expirou. Entre novamente para continuar.')
  return json ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { Authorization: `Bearer ${token}` }
}

const base = (jobId: string) => `${API_URL}/profiles/me/vagas/${encodeURIComponent(jobId)}/preparo`

/** Errors specific to this screen; the others come from aiErrorFrom (consent, 503, factuality...). */
async function errorFrom(res: Response, fallback: string): Promise<Error> {
  if (res.status === 404) {
    const body = (await res.clone().json().catch(() => ({}))) as { error?: string }
    if (body.error === 'job_not_found') return new Error('Não encontramos esta vaga. Ela pode ter sido retirada.')
    if (body.error === 'tailored_not_found') return new Error('Você ainda não salvou um currículo para esta vaga.')
  }
  if (res.status === 422) {
    const body = (await res.clone().json().catch(() => ({}))) as { error?: string; message?: string }
    if (body.error === 'skills_changed' || body.error === 'carta_longa' || body.error === 'tom_invalido') {
      return new Error(body.message || fallback)
    }
  }
  return aiErrorFrom(res, fallback)
}

const toTerms = (v: unknown): JobTerm[] =>
  (Array.isArray(v) ? v : []).map((t: Record<string, unknown>) => ({
    termo: str(t.termo),
    tem: t.tem === true,
    ...(t.aparece_como ? { aparece_como: str(t.aparece_como) } : {})
  })).filter(t => t.termo)

const toProfile = (v: unknown): CandidateProfile => {
  const p = (v ?? {}) as CandidateProfile
  return { ...p, skills: strList(p.skills), experiences: Array.isArray(p.experiences) ? p.experiences : [], education: Array.isArray(p.education) ? p.education : [] }
}

const toTone = (v: unknown): LetterTone | '' => (TONES.includes(v as LetterTone) ? (v as LetterTone) : '')

export function toPrep(raw: unknown): JobPrep {
  const r = (raw ?? {}) as Record<string, unknown>
  const vaga = (r.vaga ?? {}) as Record<string, unknown>
  const cv = r.curriculo as Record<string, unknown> | null | undefined
  const carta = r.carta as Record<string, unknown> | null | undefined
  const tons = strList(r.tons).filter((t): t is LetterTone => TONES.includes(t as LetterTone))
  return {
    vaga: { id: str(vaga.id), titulo: str(vaga.titulo), empresa: str(vaga.empresa), status: str(vaga.status) || 'open' },
    candidatado: r.candidatado === true,
    candidatado_em: r.candidatado_em ? str(r.candidatado_em) : null,
    termos: toTerms(r.termos),
    base: toProfile(r.base),
    curriculo: cv ? { perfil: toProfile(cv.perfil), salvo_em: cv.salvo_em ? str(cv.salvo_em) : null, desatualizado: cv.desatualizado === true } : null,
    carta: carta && str(carta.texto) ? { texto: str(carta.texto), tom: toTone(carta.tom), salva_em: carta.salva_em ? str(carta.salva_em) : null, avisos: strList(carta.avisos) } : null,
    enviar_curriculo: r.enviar_curriculo === true,
    enviar_carta: r.enviar_carta === true,
    tons: tons.length ? tons : TONES
  }
}

export function toTailorItem(raw: unknown): TailorItem | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const campo = str(r.campo)
  if (!campo || !/^(headline|summary|experiences\[\d+\]\.description)$/.test(campo)) return null
  const pergunta = str((r.precisa_info as { pergunta?: unknown } | undefined)?.pergunta)
  return {
    id: str(r.id) || campo,
    campo,
    original: str(r.original),
    sugerido: str(r.sugerido),
    explicacao: str(r.explicacao),
    ...(pergunta ? { precisa_info: { pergunta } } : {}),
    bloqueada: r.bloqueada === true,
    ...(r.motivo_bloqueio ? { motivo_bloqueio: str(r.motivo_bloqueio) } : {})
  }
}

export function toTailorProposal(raw: unknown): TailorProposal {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    modelo: str(r.modelo),
    itens: (Array.isArray(r.itens) ? r.itens : []).map(toTailorItem).filter((x): x is TailorItem => x !== null),
    habilidades: strList(r.habilidades),
    termos: toTerms(r.termos)
  }
}

export function toLetterProposal(raw: unknown): LetterProposal {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    modelo: str(r.modelo),
    texto: str(r.texto),
    explicacao: str(r.explicacao),
    bloqueada: r.bloqueada === true,
    ...(r.motivo_bloqueio ? { motivo_bloqueio: str(r.motivo_bloqueio) } : {}),
    ...(r.pergunta ? { pergunta: str(r.pergunta) } : {}),
    avisos: strList(r.avisos)
  }
}

/** File name from Content-Disposition (falls back to the given one). */
export function fileNameFrom(disposition: string | null, fallback: string): string {
  const m = /filename="?([^";]+)"?/i.exec(disposition ?? '')
  return m?.[1] || fallback
}

async function send<T>(url: string, init: RequestInit, fallback: string, map: (raw: unknown) => T): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) throw await errorFrom(res, fallback)
  return map(await res.json())
}

export const jobPrepApi = {
  get: (jobId: string) =>
    send(base(jobId), { headers: headers() }, 'Não foi possível abrir a preparação desta vaga.', toPrep),

  suggestResume: (jobId: string) =>
    send(`${base(jobId)}/curriculo/sugestao`, { method: 'POST', headers: headers() }, 'Não foi possível adaptar o currículo agora.', toTailorProposal),

  saveResume: (jobId: string, input: SaveTailoredInput) =>
    send(`${base(jobId)}/curriculo`, { method: 'PUT', headers: headers(true), body: JSON.stringify(input) }, 'Não foi possível salvar o currículo desta vaga.', toPrep),

  deleteResume: (jobId: string) =>
    send(`${base(jobId)}/curriculo`, { method: 'DELETE', headers: headers() }, 'Não foi possível descartar o currículo desta vaga.', toPrep),

  suggestLetter: (jobId: string, tom: LetterTone) =>
    send(`${base(jobId)}/carta/sugestao`, { method: 'POST', headers: headers(true), body: JSON.stringify({ tom }) }, 'Não foi possível sugerir a carta agora.', toLetterProposal),

  saveLetter: (jobId: string, input: SaveLetterInput) =>
    send(`${base(jobId)}/carta`, { method: 'PUT', headers: headers(true), body: JSON.stringify(input) }, 'Não foi possível salvar a carta.', toPrep),

  deleteLetter: (jobId: string) =>
    send(`${base(jobId)}/carta`, { method: 'DELETE', headers: headers() }, 'Não foi possível descartar a carta.', toPrep),

  /** Company side: adapted résumé and letter the applicant sent with the application. */
  companyMaterial: (jobId: string, profileId: string) =>
    send(`${API_URL}/jobs/${encodeURIComponent(jobId)}/candidates/${encodeURIComponent(profileId)}/material`, { headers: headers() },
      'Não foi possível abrir o currículo e a carta enviados.', (raw): CompanyMaterial => {
        const r = (raw ?? {}) as Record<string, unknown>
        return { curriculo: r.curriculo ? toProfile(r.curriculo) : null, carta: str(r.carta) }
      }),

  /** Downloads the accessible PDF: the base résumé, or the one adapted to the job. */
  async downloadPdf(jobId?: string): Promise<string> {
    const url = jobId ? `${base(jobId)}/curriculo.pdf` : `${API_URL}/profiles/me/curriculo.pdf`
    const res = await fetch(url, { headers: headers() })
    if (!res.ok) throw await errorFrom(res, 'Não foi possível gerar o PDF agora. Tente de novo.')
    const name = fileNameFrom(res.headers.get('content-disposition'), 'curriculo.pdf')
    const blob = await res.blob()
    const href = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = href
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(href), 10_000)
    return name
  }
}
