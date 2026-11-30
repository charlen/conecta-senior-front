/** "Preparar candidatura" (/vagas/:id/preparar): résumé adapted to a job, cover letter and PDF (Titan #971 #972 #974). */
import type { CandidateProfile } from './candidate'

export type LetterTone = 'cordial' | 'formal' | 'direto'

export type JobTerm = { termo: string; tem: boolean; aparece_como?: string }

export type PrepJob = { id: string; titulo: string; empresa: string; status: string }

export type SavedTailored = { perfil: CandidateProfile; salvo_em: string | null; desatualizado: boolean }

export type SavedLetter = { texto: string; tom: LetterTone | ''; salva_em: string | null; avisos: string[] }

export type JobPrep = {
  vaga: PrepJob
  candidatado: boolean
  candidatado_em: string | null
  termos: JobTerm[]
  base: CandidateProfile
  curriculo: SavedTailored | null
  carta: SavedLetter | null
  enviar_curriculo: boolean
  enviar_carta: boolean
  tons: LetterTone[]
}

/** One adapted field: "headline", "summary" or "experiences[i].description". */
export type TailorItem = {
  id: string
  campo: string
  original: string
  sugerido: string
  explicacao: string
  precisa_info?: { pergunta: string }
  bloqueada: boolean
  motivo_bloqueio?: string
}

export type TailorProposal = { modelo: string; itens: TailorItem[]; habilidades: string[]; termos: JobTerm[] }

export type LetterProposal = {
  modelo: string
  texto: string
  explicacao: string
  bloqueada: boolean
  motivo_bloqueio?: string
  pergunta?: string
  avisos: string[]
}

export type SaveTailoredInput = {
  headline?: string
  summary?: string
  skills?: string[]
  experiencias?: { indice: number; description: string }[]
  enviar: boolean
}

/** GET /jobs/:id/candidates/:profileId/material (company): only what the candidate chose to send. */
export type CompanyMaterial = { curriculo: CandidateProfile | null; carta: string }

export type SaveLetterInput = { texto: string; tom: LetterTone | ''; enviar: boolean }
