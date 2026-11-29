/** Voice interview script edited in the admin panel (contract CS-1031 / CS-1034). */

export type ScriptStatus = 'draft' | 'published' | 'archived'

export type ProfileSection = 'resumo' | 'experiencia' | 'conquistas' | 'habilidades' | 'formacao' | 'disponibilidade' | 'objetivo'

export const PROFILE_SECTIONS: { value: ProfileSection; label: string }[] = [
  { value: 'resumo', label: 'Resumo' },
  { value: 'experiencia', label: 'Experiência' },
  { value: 'conquistas', label: 'Conquistas' },
  { value: 'habilidades', label: 'Habilidades' },
  { value: 'formacao', label: 'Formação' },
  { value: 'disponibilidade', label: 'Disponibilidade' },
  { value: 'objetivo', label: 'Objetivo' }
]

export type Persona = {
  agent_name: string
  greeting: string
  closing: string
  tone: string
  voice: string
  speech_rate: number
}

export type ScriptQuestion = {
  id: string
  text: string
  goal: string
  sufficiency_criteria: string[]
  followup_hints: string[]
  good_examples: string[]
  profile_fields: string[]
  max_followups: number
  required: boolean
  enabled: boolean
  condition: string
}

export type ScriptBlock = {
  id: string
  title: string
  profile_section: ProfileSection
  enabled: boolean
  questions: ScriptQuestion[]
}

export type InterviewScript = {
  id: number
  name: string
  status: ScriptStatus
  version: number
  persona: Persona
  blocks: ScriptBlock[]
  /** user uuid, "admin-token" or "seed" */
  created_by: string | null
  published_by: string | null
  published_at: string | null
  created_at: string
  updated_at: string
}

/** One validation problem; `path` like `blocks[0].questions[1].text` (or `name`, `persona.greeting`). */
export type ScriptIssue = { path: string; message: string }
