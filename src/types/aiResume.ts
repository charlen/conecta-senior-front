// "Melhorar meu currículo com IA" (Titan CS-0955, CS-0957..0961, CS-0967, CS-0979).
// Mirrors the backend contract of /profiles/me/ai/* and /profiles/me/versoes.
// Field names stay in Portuguese because they are the JSON keys of the API.

import type { CandidateProfile } from './candidate'

export type AiConsent = {
  aceito: boolean
  /** Version of the consent text the person accepted (empty when never accepted) */
  versao_texto: string
  /** ISO date of the acceptance, null when not accepted */
  aceito_em: string | null
}

export type DiagnosisSection = {
  secao: string
  score: number
  faltando: string[]
}

export type DiagnosisGap = {
  habilidade: string
  vagas: { id: string; titulo: string }[]
  /** How the same skill already appears in the profile, with other words */
  aparece_como?: string
}

export type TransferableSkill = {
  habilidade: string
  evidencia: { experiencia_indice: number; trecho: string }
}

export type Diagnosis = {
  score: number
  secoes: DiagnosisSection[]
  lacunas: DiagnosisGap[]
  transferiveis: TransferableSkill[]
  /** false when the AI provider is off; the diagnosis itself is rule-based and still works */
  ia_disponivel: boolean
}

export type SuggestionType = 'resumo' | 'realizacoes' | 'termos' | 'etarismo' | 'habilidades'

export type Suggestion = {
  id: string
  tipo: SuggestionType
  campo: string
  original: string
  sugerido: string
  explicacao: string
  /** The AI needs a fact only the person knows (it never invents it) */
  precisa_info?: { pergunta: string }
  /** The suggestion was blocked by the safety checks and can't be applied */
  bloqueada: boolean
  motivo_bloqueio?: string
}

export type SuggestionSession = {
  sessao_id: string
  modelo: string
  criado_em: string
  sugestoes: Suggestion[]
}

export type SuggestionDecision = 'aceitar' | 'editar' | 'recusar'

export type DecisionResult = {
  perfil: CandidateProfile | null
  versao_id: string
  /** true when the matching vector was recomputed (compatible jobs changed) */
  embedding_atualizado: boolean
}

export type ProfileVersion = {
  id: string
  motivo: string
  created_at: string
}

export type RestoreResult = {
  perfil: CandidateProfile | null
  versao_id: string
}
